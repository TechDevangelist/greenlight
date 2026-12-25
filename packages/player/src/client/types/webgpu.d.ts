interface GPUTextureUsageValues {
  readonly TEXTURE_BINDING: number;
  readonly COPY_DST: number;
  readonly RENDER_ATTACHMENT: number;
  readonly STORAGE_BINDING: number;
  readonly COPY_SRC: number;
}

declare const GPUTextureUsage: GPUTextureUsageValues;
declare const GPUBufferUsage: {
  readonly UNIFORM: number;
  readonly COPY_DST: number;
  readonly MAP_READ: number;
};

interface GPUTextureView {}
interface GPUBindGroup {}
interface GPUSampler {}

interface GPUTexture {
  readonly width: number;
  readonly height: number;
  createView(): GPUTextureView;
  destroy(): void;
}

interface GPUBuffer {
  destroy(): void;
  mapAsync(mode: number): Promise<void>;
  getMappedRange(): ArrayBuffer;
  unmap(): void;
}

interface GPUBindGroupLayout {}

interface GPURenderPipeline {
  getBindGroupLayout(index: number): GPUBindGroupLayout;
}

interface GPUShaderModule {}
interface GPUCommandEncoder {
  beginRenderPass(descriptor: any): GPURenderPassEncoder;
  finish(): any;
}
interface GPURenderPassEncoder {
  setPipeline(pipeline: GPURenderPipeline): void;
  setBindGroup(index: number, bindGroup: GPUBindGroup | null): void;
  draw(vertexCount: number): void;
  end(): void;
}

interface GPUQueue {
  submit(commandBuffers: any[]): void;
  writeBuffer(buffer: GPUBuffer, offset: number, data: ArrayBufferView): void;
  copyExternalImageToTexture(source: any, destination: any, size: number[]): void;
}

interface GPUDevice {
  readonly queue: GPUQueue;
  createShaderModule(descriptor: { code: string }): GPUShaderModule;
  createTexture(descriptor: any): GPUTexture;
  createBuffer(descriptor: any): GPUBuffer;
  createRenderPipeline(descriptor: any): GPURenderPipeline;
  createBindGroup(descriptor: any): GPUBindGroup;
  createCommandEncoder(): GPUCommandEncoder;
  createSampler(descriptor: any): GPUSampler;
  destroy(): void;
}

interface GPUCanvasContext {
  configure(descriptor: any): void;
  getCurrentTexture(): GPUTexture;
}

interface GPUAdapter {
  requestDevice(): Promise<GPUDevice>;
}

interface MediaStreamTrackProcessor {
  readonly readable: ReadableStream<VideoFrame>;
}

declare var MediaStreamTrackProcessor: {
  new (descriptor: { track: MediaStreamTrack }): MediaStreamTrackProcessor;
};

declare interface Navigator {
  gpu: {
    requestAdapter(): Promise<GPUAdapter | null>;
    getPreferredCanvasFormat(): string;
  };
}
