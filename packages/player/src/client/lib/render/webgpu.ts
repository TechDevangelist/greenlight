import xCloudPlayer from '../player'
import Overlay from './overlay'


// AMD FidelityFX Super Resolution 1.0 (MIT): edge-adaptive upscale (EASU) followed by contrast-adaptive sharpening (RCAS)
const FSR_EASU_SHADER = `
    struct Params { v: vec4<f32> }
    @group(0) @binding(0) var src: texture_2d<f32>;
    @group(0) @binding(1) var<uniform> params: Params;

    fn tap(p: vec2<i32>) -> vec3<f32> {
        let d = vec2<i32>(textureDimensions(src));
        return textureLoad(src, clamp(p, vec2<i32>(0), d - vec2<i32>(1)), 0).rgb;
    }

    fn luma(c: vec3<f32>) -> f32 { return c.b * 0.5 + (c.r * 0.5 + c.g); }

    fn easuSet(dir: ptr<function, vec2<f32>>, len: ptr<function, f32>, pp: vec2<f32>,
               biS: bool, biT: bool, biU: bool, biV: bool,
               lA: f32, lB: f32, lC: f32, lD: f32, lE: f32) {
        var w = 1.0;
        if (biS) { w = (1.0 - pp.x) * (1.0 - pp.y); }
        if (biT) { w = pp.x * (1.0 - pp.y); }
        if (biU) { w = (1.0 - pp.x) * pp.y; }
        if (biV) { w = pp.x * pp.y; }

        let lenX = 1.0 / max(max(abs(lD - lC), abs(lC - lB)), 1e-6);
        let dirX = lD - lB;
        (*dir).x += dirX * w;
        let ax = clamp(abs(dirX) * lenX, 0.0, 1.0);
        *len += ax * ax * w;

        let lenY = 1.0 / max(max(abs(lE - lC), abs(lC - lA)), 1e-6);
        let dirY = lE - lA;
        (*dir).y += dirY * w;
        let ay = clamp(abs(dirY) * lenY, 0.0, 1.0);
        *len += ay * ay * w;
    }

    fn easuTap(aC: ptr<function, vec3<f32>>, aW: ptr<function, f32>, off: vec2<f32>,
               dir: vec2<f32>, len: vec2<f32>, lob: f32, clp: f32, c: vec3<f32>) {
        var v = vec2<f32>(off.x * dir.x + off.y * dir.y, off.x * -dir.y + off.y * dir.x);
        v = v * len;
        let d2 = min(dot(v, v), clp);
        var wB = 0.4 * d2 - 1.0;
        var wA = lob * d2 - 1.0;
        wB = wB * wB;
        wA = wA * wA;
        wB = 1.5625 * wB - 0.5625;
        let w = wB * wA;
        *aC += c * w;
        *aW += w;
    }

    @fragment
    fn main(@builtin(position) pos: vec4<f32>) -> @location(0) vec4<f32> {
        let inSize = vec2<f32>(textureDimensions(src));
        let outSize = params.v.xy;

        var pp = floor(pos.xy) * (inSize / outSize) + (0.5 * inSize / outSize - 0.5);
        let fp = floor(pp);
        pp = pp - fp;
        let ip = vec2<i32>(fp);

        //    b c
        //  e f g h
        //  i j k l
        //    n o
        let b = tap(ip + vec2<i32>( 0, -1));
        let c = tap(ip + vec2<i32>( 1, -1));
        let e = tap(ip + vec2<i32>(-1,  0));
        let f = tap(ip);
        let g = tap(ip + vec2<i32>( 1,  0));
        let h = tap(ip + vec2<i32>( 2,  0));
        let i = tap(ip + vec2<i32>(-1,  1));
        let j = tap(ip + vec2<i32>( 0,  1));
        let k = tap(ip + vec2<i32>( 1,  1));
        let l = tap(ip + vec2<i32>( 2,  1));
        let n = tap(ip + vec2<i32>( 0,  2));
        let o = tap(ip + vec2<i32>( 1,  2));

        let bL = luma(b); let cL = luma(c); let eL = luma(e); let fL = luma(f);
        let gL = luma(g); let hL = luma(h); let iL = luma(i); let jL = luma(j);
        let kL = luma(k); let lL = luma(l); let nL = luma(n); let oL = luma(o);

        var dir = vec2<f32>(0.0);
        var len = 0.0;
        easuSet(&dir, &len, pp, true,  false, false, false, bL, eL, fL, gL, jL);
        easuSet(&dir, &len, pp, false, true,  false, false, cL, fL, gL, hL, kL);
        easuSet(&dir, &len, pp, false, false, true,  false, fL, iL, jL, kL, nL);
        easuSet(&dir, &len, pp, false, false, false, true,  gL, jL, kL, lL, oL);

        let dir2 = dir * dir;
        var dirR = dir2.x + dir2.y;
        let zro = dirR < (1.0 / 32768.0);
        dirR = inverseSqrt(max(dirR, 1e-9));
        if (zro) { dirR = 1.0; dir.x = 1.0; }
        dir = dir * dirR;

        len = len * 0.5;
        len = len * len;
        let stretch = (dir.x * dir.x + dir.y * dir.y) / max(abs(dir.x), abs(dir.y));
        let len2 = vec2<f32>(1.0 + (stretch - 1.0) * len, 1.0 - 0.5 * len);
        let lob = 0.5 + ((0.25 - 0.04) - 0.5) * len;
        let clp = 1.0 / lob;

        var aC = vec3<f32>(0.0);
        var aW = 0.0;
        easuTap(&aC, &aW, vec2<f32>( 0.0, -1.0) - pp, dir, len2, lob, clp, b);
        easuTap(&aC, &aW, vec2<f32>( 1.0, -1.0) - pp, dir, len2, lob, clp, c);
        easuTap(&aC, &aW, vec2<f32>(-1.0,  1.0) - pp, dir, len2, lob, clp, i);
        easuTap(&aC, &aW, vec2<f32>( 0.0,  1.0) - pp, dir, len2, lob, clp, j);
        easuTap(&aC, &aW, vec2<f32>( 0.0,  0.0) - pp, dir, len2, lob, clp, f);
        easuTap(&aC, &aW, vec2<f32>(-1.0,  0.0) - pp, dir, len2, lob, clp, e);
        easuTap(&aC, &aW, vec2<f32>( 1.0,  1.0) - pp, dir, len2, lob, clp, k);
        easuTap(&aC, &aW, vec2<f32>( 2.0,  1.0) - pp, dir, len2, lob, clp, l);
        easuTap(&aC, &aW, vec2<f32>( 2.0,  0.0) - pp, dir, len2, lob, clp, h);
        easuTap(&aC, &aW, vec2<f32>( 1.0,  0.0) - pp, dir, len2, lob, clp, g);
        easuTap(&aC, &aW, vec2<f32>( 1.0,  2.0) - pp, dir, len2, lob, clp, o);
        easuTap(&aC, &aW, vec2<f32>( 0.0,  2.0) - pp, dir, len2, lob, clp, n);

        var res = aC / aW;
        res = clamp(res, min(min(f, g), min(j, k)), max(max(f, g), max(j, k)));
        return vec4<f32>(res, 1.0);
    }
`;

const FSR_RCAS_SHADER = `
    struct Params { v: vec4<f32> }
    @group(0) @binding(0) var src: texture_2d<f32>;
    @group(0) @binding(1) var<uniform> params: Params;

    fn tap(p: vec2<i32>) -> vec3<f32> {
        let d = vec2<i32>(textureDimensions(src));
        return textureLoad(src, clamp(p, vec2<i32>(0), d - vec2<i32>(1)), 0).rgb;
    }

    @fragment
    fn main(@builtin(position) pos: vec4<f32>) -> @location(0) vec4<f32> {
        let ip = vec2<i32>(floor(pos.xy));
        let b = tap(ip + vec2<i32>( 0, -1));
        let d = tap(ip + vec2<i32>(-1,  0));
        let e = tap(ip);
        let f = tap(ip + vec2<i32>( 1,  0));
        let h = tap(ip + vec2<i32>( 0,  1));

        let mn4 = min(min(b, d), min(f, h));
        let mx4 = max(max(b, d), max(f, h));
        let hitMin = min(mn4, e) / (4.0 * mx4);
        let hitMax = (vec3<f32>(1.0) - max(mx4, e)) / (4.0 * mn4 - vec3<f32>(4.0));
        let lobeRGB = max(-hitMin, hitMax);
        var lobe = max(-0.1875, min(max(lobeRGB.r, max(lobeRGB.g, lobeRGB.b)), 0.0));
        lobe = lobe * exp2(-params.v.z);

        let rcpL = 1.0 / (4.0 * lobe + 1.0);
        let res = (lobe * (b + d + f + h) + e) * rcpL;
        return vec4<f32>(clamp(res, vec3<f32>(0.0), vec3<f32>(1.0)), 1.0);
    }
`;

const PASSTHROUGH_SHADER = `
    @group(0) @binding(0) var src: texture_2d<f32>;
    @group(0) @binding(1) var srcSampler: sampler;

    @fragment
    fn main(@location(0) uv: vec2<f32>) -> @location(0) vec4<f32> {
        return textureSample(src, srcSampler, uv);
    }
`;

export default class WebGpuComponent {
    private _player:xCloudPlayer

    private _element:HTMLCanvasElement | undefined
    private _overlay:Overlay
    private _isActive: boolean = true

    private _gpuReader:ReadableStreamDefaultReader<VideoFrame> | undefined
    private _gpuVideoTexture:GPUTexture | null = null
    private _gpuDevice:GPUDevice | null = null
    private _gpuContext:GPUCanvasContext | null = null
    private _gpuBindGroup:GPUBindGroup | null = null
    private _gpuPipeline:GPURenderPipeline | null = null
    private _gpuRcasPipeline:GPURenderPipeline | null = null
    private _gpuRcasBindGroup:GPUBindGroup | null = null
    private _gpuPassthroughPipeline:GPURenderPipeline | null = null
    private _gpuPassthroughBindGroup:GPUBindGroup | null = null
    private _gpuSampler:GPUSampler | null = null
    private _gpuEasuTexture:GPUTexture | null = null
    private _gpuUniformBuffer:GPUBuffer | null = null
    private _fsrSettingsListener: ((event: Event) => void) | null = null
    private _splitCompare: number = 0
    private _resizeObserver:ResizeObserver | null = null
    private _containerElement:HTMLElement | null = null
    private _isProcessingFrame: boolean = false
    private _frameQueueSize: number = 0
    private _droppedFrames: number = 0
    private _lastFrameTime: number = 0
    private _renderingFps: number = 0
    private _frameTimeSamples: number[] = []
    private _renderDelayMs: number = 0
    private _renderDelaySamples: number[] = []

    // RCAS sharpening in stops (0 = sharpest, 2 = off); FSR default is 0.2
    private _fsrEnabled: boolean = false
    private _fsrSharpness: number = 0.2

    constructor(player:any, options:{fsrEnabled?:boolean; fsrSharpness?:number; splitCompare?:number} = {}){
        this._player = player
        this._fsrEnabled = options.fsrEnabled === true
        this._fsrSharpness = typeof options.fsrSharpness === 'number' ? options.fsrSharpness : 0.2
        this._splitCompare = typeof options.splitCompare === 'number'
            ? Math.max(0, Math.min(100, options.splitCompare))
            : 0
        this._overlay = new Overlay(this, this._player)
        this._fsrSettingsListener = (event: Event) => {
            const detail = (event as CustomEvent<{enabled?:boolean; sharpness?:number}>).detail
            if(typeof detail?.enabled === 'boolean'){
                this.setFsrEnabled(detail.enabled)
            }
            if(typeof detail?.sharpness === 'number'){
                this.setFsrSharpness(detail.sharpness)
            }
        }
        window.addEventListener('greenlight:fsr-settings', this._fsrSettingsListener)
        window.addEventListener('greenlight:split-compare', this.handleSplitCompare as EventListener)
    }

    setFsrEnabled(enabled:boolean){
        this._fsrEnabled = enabled
    }

    setFsrSharpness(sharpness:number){
        this._fsrSharpness = Math.max(0, Math.min(2, sharpness))
        if(this._gpuDevice && this._gpuUniformBuffer && this._element){
            this._gpuDevice.queue.writeBuffer(
                this._gpuUniformBuffer,
                0,
                new Float32Array([this._element.width, this._element.height, this._fsrSharpness, 0])
            )
        }
    }

    private handleSplitCompare = (event:Event) => {
        const detail = (event as CustomEvent<{split?:number}>).detail
        this._splitCompare = typeof detail?.split === 'number'
            ? Math.max(0, Math.min(100, detail.split))
            : 0
    }

    create(stream:MediaStream) {
        const videoElement = document.createElement('canvas')
        console.log('Creating WebGPU canvas element for stream:', stream);

        // videoElement.srcObject = stream
        // videoElement.autoplay = true
        // videoElement.muted = true
        // videoElement.playsInline = true
        videoElement.width = 1920
        videoElement.height = 1080
        videoElement.style.willChange = 'contents'
        // videoElement.style.imageRendering = 'pixelated' // or 'crisp-edges' for faster rendering
        // videoElement.style.objectFit = 'contain'
        // videoElement.style.backgroundColor = 'black'
        // videoElement.style.touchAction = 'none'

        const that:WebGpuComponent = this

        navigator.gpu.requestAdapter().then((adapter:any) => {
            if (!adapter) {
                console.error('Failed to get GPU adapter');
                return;
            }
            console.log('WebGPU adapter:', adapter);
            adapter.requestDevice().then((device:any) => {
                const context = videoElement.getContext("webgpu") as unknown as GPUCanvasContext | null;
                if (!context) {
                    console.error('Failed to get WebGPU context');
                    return;
                }
                const format = navigator.gpu.getPreferredCanvasFormat();
                context.configure({
                    device,
                    format,
                    alphaMode: 'opaque',
                    // Enable desynchronized mode for lower latency and reduced jitter
                    usage: GPUTextureUsage.RENDER_ATTACHMENT
                });

                this._gpuDevice = device
                this._gpuContext = context

                // Additional WebGPU setup and rendering logic would go here

                that._gpuVideoTexture = this._gpuDevice.createTexture({
                    size: [videoElement.width, videoElement.height],
                    format: "rgba8unorm",
                    usage: GPUTextureUsage.TEXTURE_BINDING |
                            GPUTextureUsage.COPY_DST |
                            GPUTextureUsage.RENDER_ATTACHMENT
                });

                const vertexModule = this._gpuDevice.createShaderModule({
                    code: `
                        struct VertexOutput {
                            @builtin(position) position: vec4<f32>,
                            @location(0) uv: vec2<f32>,
                        }

                        @vertex
                        fn main(@builtin(vertex_index) VertexIndex: u32) -> VertexOutput {
                            var pos = array<vec2<f32>, 4>(
                                vec2<f32>(-1.0, -1.0),
                                vec2<f32>( 1.0, -1.0),
                                vec2<f32>(-1.0,  1.0),
                                vec2<f32>( 1.0,  1.0)
                            );
                            var uv = array<vec2<f32>, 4>(
                                vec2<f32>(0.0, 1.0),
                                vec2<f32>(1.0, 1.0),
                                vec2<f32>(0.0, 0.0),
                                vec2<f32>(1.0, 0.0)
                            );
                            var output: VertexOutput;
                            output.position = vec4<f32>(pos[VertexIndex], 0.0, 1.0);
                            output.uv = uv[VertexIndex];
                            return output;
                        }
                    `
                });

                const easuModule = this._gpuDevice.createShaderModule({ code: FSR_EASU_SHADER });
                const rcasModule = this._gpuDevice.createShaderModule({ code: FSR_RCAS_SHADER });
                const passthroughModule = this._gpuDevice.createShaderModule({ code: PASSTHROUGH_SHADER });

                this._gpuUniformBuffer = this._gpuDevice.createBuffer({
                    size: 16,
                    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
                });

                // Pass 1 (EASU) renders into an intermediate texture, pass 2 (RCAS) sharpens it onto the canvas
                this._gpuPipeline = this._gpuDevice.createRenderPipeline({
                    vertex: { module: vertexModule, entryPoint: "main" },
                    fragment: {
                        module: easuModule,
                        entryPoint: "main",
                        targets: [{ format: "rgba8unorm" }]
                    },
                    primitive: { topology: "triangle-strip" },
                    layout: "auto",
                });

                this._gpuRcasPipeline = this._gpuDevice.createRenderPipeline({
                    vertex: { module: vertexModule, entryPoint: "main" },
                    fragment: {
                        module: rcasModule,
                        entryPoint: "main",
                        targets: [{ format }]
                    },
                    primitive: { topology: "triangle-strip" },
                    layout: "auto",
                });

                this._gpuPassthroughPipeline = this._gpuDevice.createRenderPipeline({
                    vertex: { module: vertexModule, entryPoint: "main" },
                    fragment: {
                        module: passthroughModule,
                        entryPoint: "main",
                        targets: [{ format }]
                    },
                    primitive: { topology: "triangle-strip" },
                    layout: "auto",
                });

                this._gpuSampler = this._gpuDevice.createSampler({
                    magFilter: "linear",
                    minFilter: "linear",
                    addressModeU: "clamp-to-edge",
                    addressModeV: "clamp-to-edge",
                });

                // Process video frames from the MediaStream
                // console.log('Stream tracks:', stream);
                const track = stream.getVideoTracks()[0];
                const processor = new MediaStreamTrackProcessor({ track });
                this._gpuReader = processor.readable.getReader();

                this.updateTargets();

                // Start rendering loop
                that.processVideoData().catch((error) => {
                    console.error('Error processing video data:', error);
                });
            }).catch((error:any) => {
                console.error('Failed to get WebGPU device:', error);
            });
        }).catch((error:any) => {
            console.error('Failed to get GPU adapter:', error);
        });

        // console.log('WebGPU adapter:', adapter, navigator.gpu);
        // const device = adapter.requestDevice();
        // console.log('Device:', device);
        // const context = videoElement.getContext("webgpu");
        // console.log('Context:', context);

        // const format = navigator.gpu.getPreferredCanvasFormat();
        // context.configure({ device, format });

        // Rest

        const element = document.getElementById(this._player.getElementId())
        if(element === null) {return}

        this._element = videoElement
        this._containerElement = element
        element.appendChild(this._element)
        const isStatic = getComputedStyle(element).position === 'static' ? true : false
        if(isStatic === true){
            element.style.position = 'relative'
        }

        // Make canvas fill the container
        this._element.style.width = '100%'
        this._element.style.height = '100%'
        this._element.style.display = 'block'

        // Set up resize observer to handle canvas resizing
        this._resizeObserver = new ResizeObserver(() => {
            this.resizeCanvas()
        })
        this._resizeObserver.observe(element)

        // Initial resize
        this.resizeCanvas()

        // this._element.requestVideoFrameCallback(this.processVideoMetadata.bind(this))
    }

    async processVideoData(timestamp?:number) {
        if (this._isProcessingFrame || !this._isActive) {
            return;
        }

        this._isProcessingFrame = true;

        try {
            // Non-blocking read - check if frame is available without waiting
            const { value: frame, done } = await this._gpuReader.read();
            if (done || !this._isActive || !frame) {
                this._isProcessingFrame = false;
                return;
            }

            // Frame dropping: if multiple frames queued, skip older ones to maintain order and latency
            // This prevents frames from being processed out of order
            if (this._frameQueueSize > 0) {
                frame.close();
                this._droppedFrames++;
                this._isProcessingFrame = false;
                // Continue processing next frame immediately without delay
                this.videoLoop();
                return;
            }

            this._frameQueueSize++;

            // Resize texture if video frame dimensions changed
            if (this._gpuVideoTexture && 
                (this._gpuVideoTexture.width !== frame.codedWidth || 
                 this._gpuVideoTexture.height !== frame.codedHeight)) {
                
                this._gpuVideoTexture.destroy();
                
                this._gpuVideoTexture = this._gpuDevice.createTexture({
                    size: [frame.codedWidth, frame.codedHeight],
                    format: "rgba8unorm",
                    usage: GPUTextureUsage.TEXTURE_BINDING |
                            GPUTextureUsage.COPY_DST |
                            GPUTextureUsage.RENDER_ATTACHMENT
                });

                this.updateTargets();

                console.log(`Video texture resized to ${frame.codedWidth}x${frame.codedHeight}`);
            }

            const renderStartTime = performance.now();

            // Track frame timing for FPS calculation
            if (this._lastFrameTime > 0) {
                const frameTime = renderStartTime - this._lastFrameTime;
                this._frameTimeSamples.push(frameTime);
                // Keep only last 60 samples for smooth FPS average
                if (this._frameTimeSamples.length > 60) {
                    this._frameTimeSamples.shift();
                }
                // Update FPS based on average frame time
                const avgFrameTime = this._frameTimeSamples.reduce((a, b) => a + b, 0) / this._frameTimeSamples.length;
                this._renderingFps = Math.round(1000 / avgFrameTime);
            }
            this._lastFrameTime = renderStartTime;

            // Upload the video frame to GPU
            this._gpuDevice.queue.copyExternalImageToTexture(
                { source: frame },
                { texture: this._gpuVideoTexture },
                [frame.codedWidth, frame.codedHeight]
            );

            const commandEncoder = this._gpuDevice.createCommandEncoder();
            if (!this._fsrEnabled) {
                const passthroughPass = commandEncoder.beginRenderPass({
                    colorAttachments: [{
                        view: this._gpuContext.getCurrentTexture().createView(),
                        loadOp: 'clear',
                        storeOp: 'store',
                        clearValue: { r: 0, g: 0, b: 0, a: 1 },
                    }],
                });
                passthroughPass.setPipeline(this._gpuPassthroughPipeline);
                passthroughPass.setBindGroup(0, this._gpuPassthroughBindGroup);
                passthroughPass.draw(4);
                passthroughPass.end();
            } else {
                // Pass 1: EASU upscale into the intermediate texture
                const easuPass = commandEncoder.beginRenderPass({
                    colorAttachments: [{
                        view: this._gpuEasuTexture.createView(),
                        loadOp: 'clear',
                        storeOp: 'store',
                        clearValue: { r: 0, g: 0, b: 0, a: 1 },
                    }],
                });
                easuPass.setPipeline(this._gpuPipeline);
                easuPass.setBindGroup(0, this._gpuBindGroup);
                easuPass.draw(4);
                easuPass.end();

                if(this._splitCompare > 0 && this._splitCompare < 100){
                    const canvasWidth = this._element?.width || 0
                    const canvasHeight = this._element?.height || 0
                    const splitX = Math.max(0, Math.min(canvasWidth, Math.round(canvasWidth * this._splitCompare / 100)))

                    // Original decoded frame on the left; FSR result on the right.
                    const originalPass = commandEncoder.beginRenderPass({
                        colorAttachments: [{
                            view: this._gpuContext.getCurrentTexture().createView(),
                            loadOp: 'clear',
                            storeOp: 'store',
                            clearValue: { r: 0, g: 0, b: 0, a: 1 },
                        }],
                    });
                    originalPass.setScissorRect(0, 0, splitX, canvasHeight);
                    originalPass.setPipeline(this._gpuPassthroughPipeline);
                    originalPass.setBindGroup(0, this._gpuPassthroughBindGroup);
                    originalPass.draw(4);
                    originalPass.end();

                    const rcasPass = commandEncoder.beginRenderPass({
                        colorAttachments: [{
                            view: this._gpuContext.getCurrentTexture().createView(),
                            loadOp: 'load',
                            storeOp: 'store',
                        }],
                    });
                    rcasPass.setScissorRect(splitX, 0, canvasWidth - splitX, canvasHeight);
                    rcasPass.setPipeline(this._gpuRcasPipeline);
                    rcasPass.setBindGroup(0, this._gpuRcasBindGroup);
                    rcasPass.draw(4);
                    rcasPass.end();
                } else {
                    // Pass 2: RCAS sharpen onto the canvas
                    const rcasPass = commandEncoder.beginRenderPass({
                        colorAttachments: [{
                            view: this._gpuContext.getCurrentTexture().createView(),
                            loadOp: 'clear',
                            storeOp: 'store',
                            clearValue: { r: 0, g: 0, b: 0, a: 1 },
                        }],
                    });
                    rcasPass.setPipeline(this._gpuRcasPipeline);
                    rcasPass.setBindGroup(0, this._gpuRcasBindGroup);
                    rcasPass.draw(4);
                    rcasPass.end();
                }
            }

            this._gpuDevice.queue.submit([commandEncoder.finish()]);

            const renderEndTime = performance.now();
            const renderDelay = renderEndTime - renderStartTime;

            // Track render delay (time to process and submit frame to GPU)
            this._renderDelaySamples.push(renderDelay);
            // Keep only last 60 samples for smooth average
            if (this._renderDelaySamples.length > 60) {
                this._renderDelaySamples.shift();
            }
            // Update average render delay
            this._renderDelayMs = Math.round(
                this._renderDelaySamples.reduce((a, b) => a + b, 0) / this._renderDelaySamples.length * 100
            ) / 100; // Round to 2 decimal places

            // Queue metadata frames with actual render timing
            this._player._channels.input.queueMetadataFrame({
                serverDataKey: frame.timestamp as number,
                firstFramePacketArrivalTimeMs: frame.timestamp as number,
                frameSubmittedTimeMs: renderStartTime,
                frameDecodedTimeMs: renderStartTime,
                frameRenderedTimeMs: renderEndTime,
            })

            frame.close();
            this._frameQueueSize--;

        } catch (error) {
            console.error('Error processing video frame:', error);
        } finally {
            this._isProcessingFrame = false;
            
            // Continue processing next frame immediately without vsync delay for low-latency streaming
            if (this._isActive) {
                this.videoLoop();
            }
        }
    }

    // (Re)creates the canvas-sized EASU target and the bind groups that depend on it or the video texture
    private updateTargets() {
        if (!this._gpuDevice || !this._element || !this._gpuVideoTexture ||
            !this._gpuPipeline || !this._gpuRcasPipeline ||
            !this._gpuPassthroughPipeline || !this._gpuSampler ||
            !this._gpuUniformBuffer) {
            return
        }

        const width = this._element.width
        const height = this._element.height

        if (!this._gpuEasuTexture || this._gpuEasuTexture.width !== width || this._gpuEasuTexture.height !== height) {
            this._gpuEasuTexture?.destroy()
            this._gpuEasuTexture = this._gpuDevice.createTexture({
                size: [width, height],
                format: "rgba8unorm",
                usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT
            })
        }

        this._gpuDevice.queue.writeBuffer(this._gpuUniformBuffer, 0, new Float32Array([width, height, this._fsrSharpness, 0]))

        this._gpuBindGroup = this._gpuDevice.createBindGroup({
            layout: this._gpuPipeline.getBindGroupLayout(0),
            entries: [
                { binding: 0, resource: this._gpuVideoTexture.createView() },
                { binding: 1, resource: { buffer: this._gpuUniformBuffer } },
            ]
        })

        this._gpuRcasBindGroup = this._gpuDevice.createBindGroup({
            layout: this._gpuRcasPipeline.getBindGroupLayout(0),
            entries: [
                { binding: 0, resource: this._gpuEasuTexture.createView() },
                { binding: 1, resource: { buffer: this._gpuUniformBuffer } },
            ]
        })

        this._gpuPassthroughBindGroup = this._gpuDevice.createBindGroup({
            layout: this._gpuPassthroughPipeline.getBindGroupLayout(0),
            entries: [
                { binding: 0, resource: this._gpuVideoTexture.createView() },
                { binding: 1, resource: this._gpuSampler },
            ]
        })
    }

    videoLoop() {
        this.processVideoData().catch((error) => {
            console.error('Error processing video data:', error);
        });
    }

    resizeCanvas() {
        if (!this._element || !this._containerElement || !this._gpuContext || !this._gpuDevice) {
            return
        }

        // Get the display size (CSS pixels)
        const displayWidth = this._containerElement.clientWidth
        const displayHeight = this._containerElement.clientHeight

        // Get device pixel ratio for sharp rendering on high-DPI displays
        const devicePixelRatio = window.devicePixelRatio || 1

        // Calculate the actual canvas size in device pixels
        const width = Math.floor(displayWidth * devicePixelRatio)
        const height = Math.floor(displayHeight * devicePixelRatio)

        // Check if canvas needs resizing
        if (this._element.width !== width || this._element.height !== height) {
            this._element.width = width
            this._element.height = height

            // Reconfigure the WebGPU context with the new size
            const format = navigator.gpu.getPreferredCanvasFormat()
            this._gpuContext.configure({ 
                device: this._gpuDevice, 
                format,
                alphaMode: 'opaque',
                usage: GPUTextureUsage.RENDER_ATTACHMENT
            })

            this.updateTargets()

            console.log(`Canvas resized to ${width}x${height} (display: ${displayWidth}x${displayHeight}, DPR: ${devicePixelRatio})`)
        }
    }

    // processVideoMetadata(timestamp, data:VideoFrameCallbackMetadata) {
    //     if(this._element === undefined) {return}

    //     this._element.requestVideoFrameCallback(this.processVideoMetadata.bind(this))

    //     this._player._channels.input.queueMetadataFrame({
    //         serverDataKey: data.rtpTimestamp as number,
    //         firstFramePacketArrivalTimeMs: data.receiveTime as number,
    //         frameSubmittedTimeMs: data.receiveTime as number,
    //         frameDecodedTimeMs: data.expectedDisplayTime,
    //         frameRenderedTimeMs: data.expectedDisplayTime,
    //     })
    // }

    getElement(){
        return this._element
    }

    toggleDebugOverlay(){
        this._overlay.toggleDebug()
    }

    getFrameStats() {
        return {
            droppedFrames: this._droppedFrames,
            queueSize: this._frameQueueSize,
            isProcessing: this._isProcessingFrame,
            renderingFps: this._renderingFps,
            renderDelayMs: this._renderDelayMs
        }
    }

    destroy(){
        if(this._fsrSettingsListener){
            window.removeEventListener('greenlight:fsr-settings', this._fsrSettingsListener)
            this._fsrSettingsListener = null
        }
        window.removeEventListener('greenlight:split-compare', this.handleSplitCompare as EventListener)
        const streamHolder = document.getElementById(this._player.getElementId())
        this._isActive = false
        const element = streamHolder?.querySelector('canvas')

        // Clean up GPU reader
        if(this._gpuReader){
            this._gpuReader.cancel();
            this._gpuReader = undefined;
        }

        if(this._resizeObserver){
            this._resizeObserver.disconnect()
            this._resizeObserver = null
        }

        if(this._gpuVideoTexture){
            this._gpuVideoTexture.destroy();
            this._gpuVideoTexture = null;
        }

        if(this._gpuEasuTexture){
            this._gpuEasuTexture.destroy();
            this._gpuEasuTexture = null;
        }

        if(this._overlay !== undefined){
            this._overlay.destroy()
        }

        if(element){
            element.remove()
        }

        if(this._element){
            this._element.remove()
        }
    }
}