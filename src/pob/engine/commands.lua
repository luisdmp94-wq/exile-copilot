-- Lo que la web le pide a Path of Building 2. Entra y sale JSON.
--
--   pobStart()        arranca PoB2 sin pantalla (HeadlessWrapper)
--   pobAnalyse(json)  carga una build en XML y devuelve sus números, lo que
--                     cambian los caminos propuestos y los mejores notables
--                     cercanos según el propio PoB2

local json = require("dkjson")

local function encode(value)
  return json.encode(value, { exception = function() return "null" end })
end

local function number(value)
  if type(value) ~= "number" or value ~= value or value == math.huge or value == -math.huge then
    return 0
  end
  return value
end

local RESISTS = { "Fire", "Cold", "Lightning", "Chaos" }

--- Lo que se enseña de una salida de PoB2 (la principal o la de una prueba).
local function summarise(output)
  local minion = output.Minion
  -- El daño de la habilidad elegida. FullDPS es la suma de las que el código
  -- marca con «Include in Full DPS»: no cambia al elegir otra habilidad, y se
  -- enseñaba como «Calculado para Contagio» el daño de otra. Solo se usa si la
  -- elegida no hace daño por sí misma.
  local dps = number(output.CombinedDPS) > 0 and number(output.CombinedDPS) or number(output.FullDPS)
  local summary = {
    dps = dps,
    hitDps = number(output.TotalDPS),
    dotDps = number(output.TotalDotDPS) > 0 and number(output.TotalDotDPS) or number(output.TotalDot),
    minionDps = minion and number(minion.CombinedDPS) or 0,
    averageHit = number(output.AverageHit),
    speed = number(output.Speed),
    critChance = number(output.CritChance),
    life = number(output.Life),
    energyShield = number(output.EnergyShield),
    mana = number(output.Mana),
    spirit = number(output.Spirit),
    armour = number(output.Armour),
    evasion = number(output.Evasion),
    ehp = number(output.TotalEHP),
    blockChance = number(output.BlockChance),
    movementSpeed = number(output.MovementSpeedMod),
    resists = {},
  }
  for _, elem in ipairs(RESISTS) do
    local final = number(output[elem .. "Resist"])
    summary.resists[elem:lower()] = {
      value = final,
      max = final + number(output["Missing" .. elem .. "Resist"]),
      total = number(output[elem .. "ResistTotal"]),
    }
  end
  return summary
end

--- Suma el impacto del proyectil portador (`statSet = 1`) cuando la parte de
--- veneno/DoT (`statSet = 2`, p. ej. «Poison Burst») no calcula impacto propio.
local function addCarrierHit(summary, carrierOutput)
  if not summary or not carrierOutput then return end
  local hit = number(carrierOutput.TotalDPS)
  if hit > 0 and summary.hitDps == 0 then
    summary.hitDps = hit
    summary.dps = summary.dps + hit
  end
  if summary.averageHit == 0 then summary.averageHit = number(carrierOutput.AverageHit) end
  if summary.speed == 0 then summary.speed = number(carrierOutput.Speed) end
  if summary.critChance == 0 then summary.critChance = number(carrierOutput.CritChance) end
end

local function activeConfigInput()
  local ct = build and build.configTab
  if not ct then return nil end
  local cs = ct.configSets and ct.activeConfigSetId and ct.configSets[ct.activeConfigSetId]
  return (cs and cs.input) or ct.input
end

local RANGED_TYPES = {
  ["Bow"] = true,
  ["Crossbow"] = true,
  ["Wand"] = true,
}

local MELEE_TYPES = {
  ["Quarterstaff"] = true,
  ["One Handed Mace"] = true,
  ["Two Handed Mace"] = true,
  ["One Handed Sword"] = true,
  ["Two Handed Sword"] = true,
  ["One Handed Axe"] = true,
  ["Two Handed Axe"] = true,
  ["Dagger"] = true,
  ["Claw"] = true,
  ["Spear"] = true,
  ["Flail"] = true,
  ["Talisman"] = true,
  ["Staff"] = true,
}

local VINE_SKILLS = {
  ["VineArrowPlayer"] = true,
  ["EntanglePlayer"] = true,
}

local POISON_SKILLS = {
  ["PoisonBurstArrowPlayer"] = true,
  ["GasArrowPlayer"] = true,
  ["ToxicGrenadePlayer"] = true,
  ["AcidicConcoctionPlayer"] = true,
  ["ToxicGrowthPlayer"] = true,
  ["PlagueBearerPlayer"] = true,
  ["PoisonTrapPlayer"] = true,
}

--- Ajusta automáticamente distancia realista (5 m con arco/ballesta/varita) y
--- condiciones que el propio personaje aplica por sus gemas o sus pasivas ya
--- asignadas (ralentizado, lisiado, envenenado), respetando lo que ya venga en
--- la configuración del XML.
local function autoConfigureSimulation()
  local input = activeConfigInput()
  if not input then return end
  local dirty = false

  -- 1. Distancia realista por arma (50 unidades = 5 m; por defecto PoB2 usa 20 = 2 m).
  local slots = build.itemsTab and build.itemsTab.slots
  local items = build.itemsTab and build.itemsTab.items
  if slots and items and input.enemyDistance == nil and not input.conditionAtCloseRange then
    local hasRanged, hasMelee = false, false
    for _, slotName in ipairs({ "Weapon 1", "Weapon 2" }) do
      local slot = slots[slotName]
      local item = slot and slot.selItemId and slot.selItemId > 0 and items[slot.selItemId]
      if item and item.type then
        if RANGED_TYPES[item.type] then hasRanged = true end
        if MELEE_TYPES[item.type] then hasMelee = true end
      end
    end
    if hasRanged and not hasMelee then
      input.enemyDistance = 50
      dirty = true
    end
  end

  -- 2. Condiciones activas por gemas equipadas y pasivas asignadas.
  local hasMaim, hasSlow, hasPoison, hasBleed = false, false, false, false
  local groups = (build.skillsTab and build.skillsTab.socketGroupList) or {}
  for gIdx, group in ipairs(groups) do
    if group.enabled ~= false then
      for _, gem in ipairs(group.gemList or {}) do
        if gem.enabled ~= false and gem.gemData and gem.gemData.grantedEffect then
          local ge = gem.gemData.grantedEffect
          local id = ge.id or ""
          local name = (ge.name or ""):lower()
          -- Si lleva Flecha de enredaderas o Enredar como apoyo, activar su parte «Vines» (-40 % vel. mov. → Slowed).
          if gIdx ~= build.mainSocketGroup and VINE_SKILLS[id] then
            gem.statSet = gem.statSet or {}
            gem.statSetCalcs = gem.statSetCalcs or {}
            if gem.statSet[id] == nil and gem.statSetCalcs[id] == nil then
              gem.statSet[id] = 2
              gem.statSetCalcs[id] = 2
              dirty = true
            end
            hasSlow = true
          end
          if VINE_SKILLS[id] or id == "TemporalChainsPlayer" or id == "HeraldOfPlaguePlayer"
            or name:find("hinder", 1, true) or name:find("slow", 1, true) or name:find("vine", 1, true) then
            hasSlow = true
          end
          if name:find("maim", 1, true) then
            hasMaim = true
          end
          if POISON_SKILLS[id] or (gIdx == build.mainSocketGroup and name:find("poison", 1, true)) then
            hasPoison = true
          end
          if gIdx == build.mainSocketGroup and name:find("bleed", 1, true) then
            hasBleed = true
          end
        end
      end
    end
  end

  for _, node in pairs((build.spec and build.spec.allocNodes) or {}) do
    for _, sd in ipairs(node.sd or {}) do
      local low = sd:lower()
      if low:find("to maim", 1, true) or low:find("maim on hit", 1, true) or low:find("maim enemies", 1, true) then
        hasMaim = true
      end
      if low:find("to hinder", 1, true) or low:find("hinder on hit", 1, true)
        or low:find("hinder enemies", 1, true) or low:find("are hindered", 1, true)
        or low:find("slow enemies", 1, true) then
        hasSlow = true
      end
      if low:find("to poison on hit", 1, true) or low:find("poisons enemies", 1, true) then
        hasPoison = true
      end
      if low:find("to bleed", 1, true) or low:find("bleeding on hit", 1, true) then
        hasBleed = true
      end
    end
  end

  if hasMaim and input.conditionEnemyMaimed == nil then
    input.conditionEnemyMaimed = true
    dirty = true
  end
  if (hasSlow or hasMaim) and input.conditionEnemyHindered == nil then
    input.conditionEnemyHindered = true
    dirty = true
  end
  if hasPoison and input.conditionEnemyPoisoned == nil then
    input.conditionEnemyPoisoned = true
    dirty = true
  end
  if hasBleed and input.conditionEnemyBleeding == nil then
    input.conditionEnemyBleeding = true
    dirty = true
  end

  if dirty then
    build.configTab:BuildModList()
    build.calcsTab:BuildOutput()
  end
end

local DOT_STATSET_LABELS = {
  ["Damage over Time"] = true,
  ["Poison Burst"] = true,
  ["Poison Cloud"] = true,
  ["Vines"] = true,
  ["Ignite"] = true,
  ["Ignited Ground"] = true,
}

local function isDotStatSet(ss)
  if type(ss) ~= "table" then return false end
  if ss.label and DOT_STATSET_LABELS[ss.label] then return true end
  for _, st in ipairs(ss.stats or {}) do
    if st == "display_skill_poisons_without_hit" or st:find("_damage_to_deal_per_minute", 1, true) then
      return true
    end
  end
  return false
end

--- Si la habilidad principal tiene una parte propia de veneno/DoT (como Flecha
--- de estallido venenoso, Flecha de gas, Drenar esencia o Exanguinar) y el XML
--- dejó el statSet por defecto (1, el proyectil portador con 0 de DoT), cambia
--- al statSet de veneno/DoT. Si además esa parte no calcula el impacto portador
--- (`TotalDPS == 0`), devuelve `{ gem = mainGem, effectId = ge.id }` para sumar
--- en una segunda pasada ligera (`skipEHP = true`) el impacto del proyectil.
local function selectDotStatSetIfApplicable()
  local base = build.calcsTab.mainOutput
  local baseDot = number(base.TotalDotDPS) > 0 and number(base.TotalDotDPS) or number(base.TotalDot)

  local env = build.calcsTab.mainEnv
  local mainSkill = env and env.player and env.player.mainSkill
  local ge = mainSkill and mainSkill.activeEffect and mainSkill.activeEffect.grantedEffect
  local group = build.skillsTab and build.skillsTab.socketGroupList and build.skillsTab.socketGroupList[build.mainSocketGroup]
  if not ge or not group or type(ge.statSets) ~= "table" or #ge.statSets <= 1 then
    return base, nil
  end

  local mainGem = nil
  for _, gem in ipairs(group.gemList or {}) do
    if gem.enabled ~= false and gem.gemData and gem.gemData.grantedEffect == ge then
      mainGem = gem
      break
    end
  end
  if not mainGem then
    return base, nil
  end

  local pinned = (mainGem.statSet and mainGem.statSet[ge.id]) or (mainGem.statSetCalcs and mainGem.statSetCalcs[ge.id])
  if pinned and pinned ~= 1 then
    return base, nil
  end

  local dotIdx = nil
  for idx = 2, #ge.statSets do
    if isDotStatSet(ge.statSets[idx]) then
      dotIdx = idx
      break
    end
  end
  if not dotIdx then
    return base, nil
  end

  local carrierHasHit = number(base.TotalDPS) > 0

  mainGem.statSet = mainGem.statSet or {}
  mainGem.statSetCalcs = mainGem.statSetCalcs or {}
  mainGem.statSet[ge.id] = dotIdx
  mainGem.statSetCalcs[ge.id] = dotIdx
  build.calcsTab:BuildOutput()

  local dotBase = build.calcsTab.mainOutput
  local dotVal = number(dotBase.TotalDotDPS) > 0 and number(dotBase.TotalDotDPS) or number(dotBase.TotalDot)
  if dotVal <= baseDot then
    mainGem.statSet[ge.id] = 1
    mainGem.statSetCalcs[ge.id] = 1
    build.calcsTab:BuildOutput()
    return build.calcsTab.mainOutput, nil
  end

  if carrierHasHit and number(dotBase.TotalDPS) == 0 then
    return dotBase, { gem = mainGem, effectId = ge.id }
  end
  return dotBase, nil
end

local function lineCounts()
  local unsupported = {}
  for _, slot in pairs(build.itemsTab.slots or {}) do
    local item = slot.selItemId and slot.selItemId > 0 and build.itemsTab.items[slot.selItemId]
    if item and not slot.inactive then
      for _, listName in ipairs({ "implicitModLines", "explicitModLines", "enchantModLines", "runeModLines" }) do
        for _, line in ipairs(item[listName] or {}) do
          -- «Used when…» de los amuletos de carga: PoB2 no los modela, no es un error.
          if line.extra and not line.line:match("^Used when") then
            unsupported[#unsupported + 1] = { item = item.name, line = line.line }
          end
        end
      end
    end
  end
  return unsupported
end

local function socketGroups()
  local groups = {}
  for index, group in ipairs(build.skillsTab.socketGroupList) do
    local names = {}
    for _, gem in ipairs(group.gemList or {}) do
      if gem.gemData and gem.enabled ~= false then names[#names + 1] = gem.gemData.name end
    end
    groups[#groups + 1] = {
      index = index,
      label = group.displayLabel or group.label or "",
      enabled = group.enabled ~= false,
      main = index == build.mainSocketGroup,
      gems = names,
    }
  end
  return groups
end

local function mainSkillName()
  local env = build.calcsTab.mainEnv
  local skill = env and env.player and env.player.mainSkill
  if skill and skill.activeEffect and skill.activeEffect.grantedEffect then
    return skill.activeEffect.grantedEffect.name, skill.activeEffect.level
  end
  return nil, nil
end

local function nodeSet(ids)
  local set, count = {}, 0
  for _, id in ipairs(ids or {}) do
    local node = build.spec.nodes[tonumber(id)]
    if node and not node.alloc then
      set[node] = true
      count = count + 1
    end
  end
  return set, count
end

function pobStart()
  local ok, err = pcall(dofile, "HeadlessWrapper.lua")
  if not ok then return encode({ error = tostring(err) }) end
  if not build then
    return encode({ error = tostring(__mainObject__ and __mainObject__.promptMsg or "PoB2 no arrancó") })
  end
  return encode({ ok = true, version = launch and launch.versionNumber or nil })
end

--- Carga una build en XML. Devuelve el texto del error, o nil si ha ido bien.
local function openBuild(xml)
  local ok, err = pcall(loadBuildFromXML, xml, "exile-copilot")
  if not ok then return tostring(err) end
  if __mainObject__.promptMsg then
    local message = __mainObject__.promptMsg
    __mainObject__.promptMsg = nil
    return tostring(message)
  end
  if not build.calcsTab or not build.calcsTab.mainOutput then
    return "PoB2 no calculó esta build"
  end
  return nil
end

--- La build abierta para comparar piezas (`pobGearOpen`). Se queda viva entre
--- una pieza y otra: así cada pieza cuesta una cuenta y no volver a cargarlo todo.
local gear = nil

function pobAnalyse(argsText)
  gear = nil
  local args = json.decode(argsText)
  if type(args) ~= "table" or type(args.xml) ~= "string" then
    return encode({ error = "bad arguments" })
  end
  local openError = openBuild(args.xml)
  if openError then return encode({ error = openError }) end

  autoConfigureSimulation()
  local base, carrierInfo = selectDotStatSetIfApplicable()
  local dotStatSetIdx = carrierInfo and carrierInfo.gem.statSet and carrierInfo.gem.statSet[carrierInfo.effectId] or nil
  local skillName, skillLevel = mainSkillName()
  local result = {
    main = summarise(base),
    skill = { name = skillName, level = skillLevel },
    groups = socketGroups(),
    unsupported = lineCounts(),
    candidates = {},
    explore = {},
  }

  local calcFunc = build.calcsTab:GetMiscCalculator()
  local candidateSets = {}
  local exploreSets = {}

  -- Lo que cambian los caminos que propone la web.
  for _, candidate in ipairs(args.candidates or {}) do
    local set, count = nodeSet(candidate.path)
    if count > 0 then
      local okCalc, output = pcall(calcFunc, { addNodes = set })
      if okCalc and output then
        local idx = #result.candidates + 1
        result.candidates[idx] = { id = candidate.id, points = count, after = summarise(output) }
        candidateSets[idx] = set
      end
    end
  end

  -- Los mejores notables cercanos según PoB2: camino corto, más daño o más aguante por punto.
  local explore = args.explore
  if type(explore) == "table" then
    local maxPoints = tonumber(explore.maxPoints) or 8
    local scanned = 0
    for id, node in pairs(build.spec.nodes) do
      -- Solo notables: una clave cambia cómo funciona el personaje y no se propone así.
      if not node.alloc and node.type == "Notable" and not node.ascendancyName
        and node.path and #node.path > 0 and #node.path <= maxPoints then
        local set = {}
        local ids = {}
        for _, step in ipairs(node.path) do
          set[step] = true
          ids[#ids + 1] = tostring(step.id)
        end
        local okCalc, output = pcall(calcFunc, { addNodes = set })
        scanned = scanned + 1
        if okCalc and output then
          local idx = #result.explore + 1
          result.explore[idx] = { id = tostring(id), points = #node.path, path = ids, after = summarise(output) }
          exploreSets[idx] = set
        end
      end
    end
    result.scanned = scanned
  end

  -- Segunda pasada rápida (sin EHP) para sumar el impacto del proyectil portador
  -- cuando la habilidad separa impacto (statSet 1) y veneno/DoT (statSet 2).
  if carrierInfo then
    carrierInfo.gem.statSet[carrierInfo.effectId] = 1
    carrierInfo.gem.statSetCalcs[carrierInfo.effectId] = 1
    build.calcsTab:BuildOutput()
    addCarrierHit(result.main, build.calcsTab.mainOutput)
    local carrierCalc = build.calcsTab:GetMiscCalculator()
    for idx, entry in ipairs(result.candidates) do
      local okC, cOut = pcall(carrierCalc, { addNodes = candidateSets[idx] }, false, nil, true)
      if okC and cOut then addCarrierHit(entry.after, cOut) end
    end
    for idx, entry in ipairs(result.explore) do
      local okC, cOut = pcall(carrierCalc, { addNodes = exploreSets[idx] }, false, nil, true)
      if okC and cOut then addCarrierHit(entry.after, cOut) end
    end
  end

  -- Auditoría de asistencias equipadas y simulación de candidatas/sustituciones.
  local wantsSupports = type(args.supports) == "table" and #args.supports > 0
  local wantsAudit = args.auditEquippedSupports == true
  if wantsSupports or wantsAudit then
    local group = build.skillsTab and build.skillsTab.socketGroupList and build.skillsTab.socketGroupList[build.mainSocketGroup]
    if group and type(group.gemList) == "table" then
      local function measureMainGroup()
        pcall(function() build.skillsTab:ProcessSocketGroup(group) end)
        if carrierInfo and dotStatSetIdx then
          carrierInfo.gem.statSet[carrierInfo.effectId] = dotStatSetIdx
          carrierInfo.gem.statSetCalcs[carrierInfo.effectId] = dotStatSetIdx
        end
        local okS = pcall(function() build.calcsTab:BuildOutput() end)
        if not okS or not build.calcsTab.mainOutput then
          return nil
        end
        local after = summarise(build.calcsTab.mainOutput)
        if carrierInfo then
          carrierInfo.gem.statSet[carrierInfo.effectId] = 1
          carrierInfo.gem.statSetCalcs[carrierInfo.effectId] = 1
          pcall(function() build.calcsTab:BuildOutput() end)
          addCarrierHit(after, build.calcsTab.mainOutput)
        end
        return after
      end

      if wantsAudit then
        result.equippedSupports = {}
        local audited = 0
        for _, gem in ipairs(group.gemList) do
          if audited >= 8 then break end
          if gem.enabled ~= false and gem.gemData and gem.gemData.grantedEffect and gem.gemData.grantedEffect.support and gem.gemData.name then
            gem.enabled = false
            local afterWithout = measureMainGroup()
            gem.enabled = true
            if afterWithout then
              audited = audited + 1
              result.equippedSupports[audited] = {
                name = gem.gemData.name,
                afterWithout = afterWithout,
              }
            end
          end
        end
        pcall(function() build.skillsTab:ProcessSocketGroup(group) end)
      end

      if wantsSupports then
        local supportByName = {}
        for gemKey, gem in pairs((build.data and build.data.gems) or {}) do
          if gem and gem.grantedEffect and gem.grantedEffect.support and gem.name then
            local entry = { gemKey = gemKey, gemData = gem }
            supportByName[gem.name] = entry
            supportByName[gem.name:lower()] = entry
          end
        end
        local existingByLower = {}
        for _, gem in ipairs(group.gemList) do
          if gem.enabled ~= false and gem.gemData and gem.gemData.grantedEffect and gem.gemData.grantedEffect.support and gem.gemData.name then
            existingByLower[gem.gemData.name:lower()] = gem
          end
        end
        result.supports = {}
        local limit = math.min(#args.supports, 28)
        for i = 1, limit do
          local cand = args.supports[i]
          local wanted = cand and cand.name or ""
          local replaceName = (cand and type(cand.replace) == "string" and cand.replace ~= "") and cand.replace or nil
          local found = supportByName[wanted] or supportByName[wanted:lower()]
          if found then
            local gemKey = found.gemKey
            local gemData = found.gemData
            local wantedKey = gemData.name:lower()
            local makeSynthetic = function()
              return {
                gemData = gemData,
                gemId = gemKey,
                skillId = gemData.grantedEffectId,
                variantId = gemData.variantId,
                nameSpec = gemData.name,
                level = 1,
                quality = 0,
                count = 1,
                enabled = true,
                enableGlobal1 = true,
                enableGlobal2 = true,
                fromItem = false,
              }
            end
            if replaceName then
              local replaceKey = replaceName:lower()
              local replacedGem = existingByLower[replaceKey]
              local alreadyHasCandidate = existingByLower[wantedKey] ~= nil and wantedKey ~= replaceKey
              if replacedGem and not alreadyHasCandidate and wantedKey ~= replaceKey then
                local synthetic = makeSynthetic()
                replacedGem.enabled = false
                group.gemList[#group.gemList + 1] = synthetic
                local after = measureMainGroup()
                table.remove(group.gemList)
                replacedGem.enabled = true
                if after then
                  result.supports[#result.supports + 1] = {
                    id = tostring(cand.id or wanted),
                    name = wanted,
                    replace = replaceName,
                    after = after,
                  }
                end
              end
            elseif not existingByLower[wantedKey] then
              local synthetic = makeSynthetic()
              group.gemList[#group.gemList + 1] = synthetic
              local after = measureMainGroup()
              table.remove(group.gemList)
              if after then
                result.supports[#result.supports + 1] = {
                  id = tostring(cand.id or wanted),
                  name = wanted,
                  after = after,
                }
              end
            end
          end
        end
        pcall(function() build.skillsTab:ProcessSocketGroup(group) end)
      end

      if carrierInfo and dotStatSetIdx then
        carrierInfo.gem.statSet[carrierInfo.effectId] = dotStatSetIdx
        carrierInfo.gem.statSetCalcs[carrierInfo.effectId] = dotStatSetIdx
      end
    end
  end

  return encode(result)
end

local HIT_TYPES = { "Physical", "Fire", "Cold", "Lightning", "Chaos" }

--- Los números de una prueba más lo que solo interesa al cambiar una pieza: el
--- golpe más fuerte que se aguanta de cada tipo y los atributos que faltan.
local function gearSummary(output)
  local summary = summarise(output)
  summary.maxHit = {}
  for _, kind in ipairs(HIT_TYPES) do
    summary.maxHit[kind:lower()] = number(output[kind .. "MaximumHitTaken"])
  end
  summary.lacks = {}
  for _, attr in ipairs({ "Str", "Dex", "Int" }) do
    summary.lacks[attr:lower()] = math.max(0, number(output["Req" .. attr]) - number(output[attr]))
  end
  return summary
end

--- Cambia la parte de la habilidad que se mide (1 = proyectil, `idx` = veneno/DoT).
local function setCarrierPart(idx)
  gear.carrier.gem.statSet[gear.carrier.effectId] = idx
  gear.carrier.gem.statSetCalcs[gear.carrier.effectId] = idx
end

--- Los números del personaje con ese cambio de pieza.
local function gearOutput(override)
  local after = gearSummary(gear.calc(override))
  if gear.carrier then
    setCarrierPart(1)
    local ok, output = pcall(gear.calc, override, false, nil, true)
    setCarrierPart(gear.dotPart)
    if ok and output then addCarrierHit(after, output) end
  end
  return after
end

--- Abre la build para comparar piezas con lo que lleva puesto.
function pobGearOpen(argsText)
  gear = nil
  local args = json.decode(argsText)
  if type(args) ~= "table" or type(args.xml) ~= "string" then
    return encode({ error = "bad arguments" })
  end
  local openError = openBuild(args.xml)
  if openError then return encode({ error = openError }) end
  autoConfigureSimulation()
  -- Con dos juegos de armas, se mide con el que más pega la habilidad elegida: el
  -- código de PoB2 dice «juego 1» aunque el arma buena esté en el segundo.
  local swap = build.itemsTab.slots["Weapon 1 Swap"]
  if swap and swap.selItemId and swap.selItemId > 0 then
    local itemSet = build.itemsTab.activeItemSet
    local before = itemSet.weaponSet or 1
    local bestSet, bestDps = before, summarise(build.calcsTab.mainOutput).dps
    local other = before == 1 and 2 or 1
    itemSet.weaponSet = other
    build.calcsTab:BuildOutput()
    if summarise(build.calcsTab.mainOutput).dps > bestDps then bestSet = other end
    itemSet.weaponSet = bestSet
    build.calcsTab:BuildOutput()
  end
  local _, carrier = selectDotStatSetIfApplicable()
  gear = {
    carrier = carrier,
    dotPart = carrier and carrier.gem.statSet[carrier.effectId] or nil,
    calc = build.calcsTab:GetMiscCalculator(),
  }
  local skillName, skillLevel = mainSkillName()
  gear.main = gearOutput(nil)
  return encode({
    main = gear.main,
    skill = { name = skillName, level = skillLevel },
    groups = socketGroups(),
    level = number(build.characterLevel),
  })
end

local function runeCount(item)
  local count = 0
  for _, rune in ipairs(item and item.runes or {}) do
    if rune and rune ~= "None" then count = count + 1 end
  end
  if count == 0 and item and item.runeModLines and #item.runeModLines > 0 then count = #item.runeModLines end
  return count
end

--- Mide una pieza (texto en inglés) en cada hueco donde cabe. Como el cartel de
--- comparar del propio PoB2, pero en JSON.
function pobGearTry(argsText)
  if not gear then return encode({ error = "no build" }) end
  local args = json.decode(argsText)
  if type(args) ~= "table" or type(args.item) ~= "string" then
    return encode({ error = "bad arguments" })
  end
  local okItem, item = pcall(function()
    local made = new("Item"):Item(args.item)
    if made.base then made:BuildModList() end
    return made
  end)
  if not okItem then return encode({ error = tostring(item) }) end
  if not item or not item.base then return encode({ unknown = true, slots = {} }) end

  local unsupported = {}
  for _, listName in ipairs({ "implicitModLines", "explicitModLines", "enchantModLines", "runeModLines" }) do
    for _, line in ipairs(item[listName] or {}) do
      if line.extra and not line.line:match("^Used when") then unsupported[#unsupported + 1] = line.line end
    end
  end

  local itemsTab = build.itemsTab
  local env = build.calcsTab.mainEnv
  local weaponSet = env and env.weaponSet or itemsTab.activeItemSet.weaponSet
  local slots = {}
  if not item.base.flask and not item.base.charm then
    for slotName, slot in pairs(itemsTab.slots) do
      if itemsTab:IsItemValidForSlot(item, slotName) and not slot.inactive
        and (not slot.weaponSet or slot.weaponSet == weaponSet) and (slot.weaponSet or slot.shown()) then
        local worn = slot.selItemId and slot.selItemId > 0 and itemsTab.items[slot.selItemId] or nil
        local okCalc, after = pcall(gearOutput, { repSlotName = slot.slotName, repItem = item })
        if okCalc then
          slots[#slots + 1] = {
            slot = slot.slotName,
            worn = worn and { name = worn.title or worn.name, base = worn.baseName, runes = runeCount(worn) } or nil,
            after = after,
          }
        end
      end
    end
  end
  table.sort(slots, function(a, b) return a.slot < b.slot end)
  return encode({
    main = gear.main,
    base = item.baseName,
    type = item.type,
    runes = runeCount(item),
    unsupported = unsupported,
    slots = slots,
  })
end

--- Clases y ascendencias del árbol de PoB2, con los ids que usa su XML.
function pobClasses()
  local tree = build.spec.tree
  local list = {}
  for _, class in pairs(tree.classes) do
    local ascendancies = {}
    for index, ascendancy in pairs(class.classes or {}) do
      if index ~= 0 and ascendancy.internalId then
        ascendancies[#ascendancies + 1] = { internalId = ascendancy.internalId, name = ascendancy.name or ascendancy.id }
      end
    end
    table.sort(ascendancies, function(a, b) return a.internalId < b.internalId end)
    list[#list + 1] = { name = class.name, integerId = class.integerId, ascendancies = ascendancies }
  end
  table.sort(list, function(a, b) return a.integerId < b.integerId end)
  return encode(list)
end

--- Gemas de PoB2: id del juego, variante, nombre y nivel de personaje que pide cada nivel.
function pobGems()
  local list = {}
  for _, gem in pairs(build.data.gems) do
    local effect = gem.grantedEffect
    if effect and gem.gameId then
      local maxLevel = gem.naturalMaxLevel or 1
      if not effect.levels[maxLevel] then maxLevel = #effect.levels end
      local requirements = {}
      for level = 1, maxLevel do
        requirements[level] = effect.levels[level] and effect.levels[level].levelRequirement or 0
      end
      list[#list + 1] = {
        gameId = gem.gameId,
        variantId = gem.variantId,
        name = gem.name,
        support = effect.support and true or false,
        levels = requirements,
      }
    end
  end
  table.sort(list, function(a, b) return a.name < b.name end)
  return encode(list)
end

--- Lo mismo, con los argumentos en un archivo del disco virtual (textos largos).
local function withFile(command)
  return function(path)
    local handle = io.open(path, "r")
    if not handle then return encode({ error = "missing " .. tostring(path) }) end
    local text = handle:read("*a")
    handle:close()
    return command(text)
  end
end

pobAnalyseFile = withFile(pobAnalyse)
pobGearOpenFile = withFile(pobGearOpen)
pobGearTryFile = withFile(pobGearTry)

return "commands"
