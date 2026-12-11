// Metro turns image imports into an asset id for <Image source>.
declare module "*.png" {
  const source: number;
  export default source;
}
