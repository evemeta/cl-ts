import {
  defer,
  map,
  mergeMap,
  MonoTypeOperatorFunction,
  of,
  pipe,
  retry,
  throwError,
  timer
} from 'rxjs';
import {RpcError, UnaryCall} from '@protobuf-ts/runtime-rpc';
import {
  MethodInfo,
  ServiceInfo
} from '@protobuf-ts/runtime-rpc/build/types/reflection-info';
import {GrpcWebFetchTransport} from '@protobuf-ts/grpcweb-transport';
import {
  NextUnaryFn,
  RpcInterceptor
} from '@protobuf-ts/runtime-rpc/build/types/rpc-interceptor';
import {RpcOptions} from '@protobuf-ts/runtime-rpc/build/types/rpc-options';
import {IGetter} from '../interfaces/common/IGetter';

export abstract class Service<TService extends ServiceInfo> {
  protected service: TService;
  protected serviceOperators?: MonoTypeOperatorFunction<any>[];
  private globalOperators?: MonoTypeOperatorFunction<any>[] = [
    retryInternalServerErrorOperator()
  ];

  protected constructor(
    baseUrl: string,
    serviceClass: new (_transport: GrpcWebFetchTransport) => TService,
    tokenGetter?: IGetter<string | undefined>,
    authorizationHeaderName: string = 'Authorization'
  ) {
    const authorizationTokenRpcInterceptor: RpcInterceptor = {
      interceptUnary(
        next: NextUnaryFn,
        method: MethodInfo,
        input: object,
        options: RpcOptions
      ): UnaryCall {
        options.meta = options.meta ?? {};
        if (tokenGetter) {
          options.meta[authorizationHeaderName] = 'Bearer ' + tokenGetter.val();
        }
        return next(method, input, options);
      }
    };
    const grpcWebFetchTransport = new GrpcWebFetchTransport({
      baseUrl: baseUrl,
      interceptors: [authorizationTokenRpcInterceptor]
    });
    this.service = new serviceClass(grpcWebFetchTransport);
  }

  protected sendRequest<I extends object, O extends object>(
    fn: (args: I, options?: RpcOptions) => UnaryCall<I, O>,
    args?: I,
    options?: RpcOptions,
    useServiceOperators = true
  ) {
    const operators = [
      ...(this.serviceOperators ?? []),
      ...(this.globalOperators ?? [])
    ];

    const a = args ? args : ({} as I);
    const createUnaryCall = () => {
      return fn.bind(this.service)(a, options);
    };

    const baseOutput = defer(() => of(createUnaryCall())).pipe(
      mergeMap((unaryCall) => unaryCall.then()),
      map((a) => a.response)
    );
    //@ts-ignore
    const finalOutput = useServiceOperators ? baseOutput.pipe(...operators) : baseOutput;
    return finalOutput as typeof baseOutput;
  }
}

function retryInternalServerErrorOperator<T>(): MonoTypeOperatorFunction<T> {
  const retryDelay = 1000;
  const retryCount = 2;
  const retryableRpcErrorCodes: string[] = ['RESOURCE_EXHAUSTED', 'DEADLINE_EXCEEDED', 'INTERNAL', 'UNAVAILABLE'];
  return pipe(
    retry({
      count: retryCount,
      delay: (error) => {
        if (
          error instanceof RpcError &&
          retryableRpcErrorCodes.includes(error.code)
        ) {
          return timer(retryDelay);
        }
        return throwError(() => error);
      },
      resetOnSuccess: true
    })
  );
}
