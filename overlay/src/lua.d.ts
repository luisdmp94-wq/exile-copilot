/** Los .lua de Path of Building entran en el programa como texto (`build.mjs`). */
declare module "*.lua" {
  const text: string;
  export default text;
}
