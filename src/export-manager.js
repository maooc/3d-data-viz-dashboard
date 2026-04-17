import * as THREE from 'three';

export class ExportManager {
    constructor(scene, camera, renderer, controls) {
        this.scene = scene;
        this.camera = camera;
        this.renderer = renderer;
        this.controls = controls;
        this.mediaRecorder = null;
        this.recordedChunks = [];
        this.isRecording = false;
    }

    // 导出高清图片
    exportImage(options = {}) {
        const {
            width = 3840,
            height = 2160,
            format = 'png',
            quality = 1.0
        } = options;

        // 保存当前渲染器尺寸
        const originalSize = {
            width: this.renderer.domElement.width,
            height: this.renderer.domElement.height
        };

        // 创建高分辨率渲染目标
        const renderTarget = new THREE.WebGLRenderTarget(width, height, {
            minFilter: THREE.LinearFilter,
            magFilter: THREE.LinearFilter,
            format: THREE.RGBAFormat,
            encoding: THREE.sRGBEncoding
        });

        // 调整相机比例
        const originalAspect = this.camera.aspect;
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();

        // 渲染到目标
        this.renderer.setRenderTarget(renderTarget);
        this.renderer.render(this.scene, this.camera);

        // 读取像素数据
        const buffer = new Uint8Array(width * height * 4);
        this.renderer.readRenderTargetPixels(renderTarget, 0, 0, width, height, buffer);

        // 恢复相机和渲染器
        this.camera.aspect = originalAspect;
        this.camera.updateProjectionMatrix();
        this.renderer.setRenderTarget(null);
        this.renderer.setSize(originalSize.width, originalSize.height);

        // 创建 Canvas 并翻转 Y 轴（WebGL 坐标系与 Canvas 不同）
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        const imageData = ctx.createImageData(width, height);

        // 翻转 Y 轴
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const srcIdx = ((height - 1 - y) * width + x) * 4;
                const dstIdx = (y * width + x) * 4;
                imageData.data[dstIdx] = buffer[srcIdx];
                imageData.data[dstIdx + 1] = buffer[srcIdx + 1];
                imageData.data[dstIdx + 2] = buffer[srcIdx + 2];
                imageData.data[dstIdx + 3] = buffer[srcIdx + 3];
            }
        }

        ctx.putImageData(imageData, 0, 0);

        // 转换为 Blob 并下载
        const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';
        canvas.toBlob((blob) => {
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `3d-viz-${Date.now()}.${format}`;
            link.click();
            URL.revokeObjectURL(url);
        }, mimeType, quality);

        renderTarget.dispose();

        return {
            success: true,
            width,
            height,
            format
        };
    }

    // 开始录制视频
    startVideoRecording(options = {}) {
        if (this.isRecording) {
            return { success: false, error: '已经在录制中' };
        }

        const {
            fps = 30,
            duration = 10,
            width = 1920,
            height = 1080
        } = options;

        // 创建 MediaRecorder
        const canvas = this.renderer.domElement;
        const stream = canvas.captureStream(fps);

        // 获取支持的 MIME 类型
        const mimeTypes = [
            'video/webm;codecs=vp9',
            'video/webm;codecs=vp8',
            'video/webm',
            'video/mp4'
        ];

        let selectedMimeType = '';
        for (const type of mimeTypes) {
            if (MediaRecorder.isTypeSupported(type)) {
                selectedMimeType = type;
                break;
            }
        }

        if (!selectedMimeType) {
            return { success: false, error: '浏览器不支持视频录制' };
        }

        this.recordedChunks = [];
        this.mediaRecorder = new MediaRecorder(stream, {
            mimeType: selectedMimeType,
            videoBitsPerSecond: 5000000
        });

        this.mediaRecorder.ondataavailable = (event) => {
            if (event.data.size > 0) {
                this.recordedChunks.push(event.data);
            }
        };

        this.mediaRecorder.onstop = () => {
            const blob = new Blob(this.recordedChunks, { type: selectedMimeType });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            const ext = selectedMimeType.includes('mp4') ? 'mp4' : 'webm';
            link.download = `3d-viz-video-${Date.now()}.${ext}`;
            link.click();
            URL.revokeObjectURL(url);
            this.recordedChunks = [];
            this.isRecording = false;
        };

        this.mediaRecorder.start();
        this.isRecording = true;

        // 自动停止
        if (duration > 0) {
            setTimeout(() => {
                this.stopVideoRecording();
            }, duration * 1000);
        }

        return {
            success: true,
            fps,
            duration,
            mimeType: selectedMimeType
        };
    }

    // 停止录制视频
    stopVideoRecording() {
        if (!this.isRecording || !this.mediaRecorder) {
            return { success: false, error: '没有正在进行的录制' };
        }

        if (this.mediaRecorder.state !== 'inactive') {
            this.mediaRecorder.stop();
        }

        return { success: true };
    }

    // 检查是否正在录制
    isVideoRecording() {
        return this.isRecording;
    }
}
