export type ListenerCreator<OUTPUT> = (fn: (val: OUTPUT) => any) => () => void;
