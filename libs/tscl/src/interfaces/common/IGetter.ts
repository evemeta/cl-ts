export interface IGetter<OUTPUT> {
  val: () => OUTPUT;
  onChange: (fn: (val: OUTPUT, prev: OUTPUT | undefined) => any) => () => void;
  onAutoChange: (
    fn: (val: OUTPUT, prev: OUTPUT | undefined) => any
  ) => () => void;
}
