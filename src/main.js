import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

class DataDashboard {
    constructor() {
        this.container = document.getElementById('container');
        this.dataType = 'sales';
        this.chartType = 'bars';
        this.animation = 'grow';
        this.dataPoints = 30;
        this.data = [];
        this.objects = [];
        this.clock = new THREE.Clock();
        this.frameCount = 0;
        this.lastTime = performance.now();
        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2();
        
        this.isRecording = false;
        this.mediaRecorder = null;
        this.recordedChunks = [];
        this.recordingStartTime = 0;
        this.recordingInterval = null;
        
        this.init();
        this.loadConfigFromURL();
        this.generateData();
        this.createChart();
        this.setupEventListeners();
        this.animate();
    }
    
    init() {
        this.scene = new THREE.Scene();
        
        this.camera = new THREE.PerspectiveCamera(
            60,
            window.innerWidth / window.innerHeight,
            0.1,
            1000
        );
        this.camera.position.set(30, 25, 30);
        
        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.setClearColor(0x1a1a2e);
        this.container.appendChild(this.renderer.domElement);
        
        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;
        
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
        this.scene.add(ambientLight);
        
        const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
        directionalLight.position.set(10, 20, 10);
        this.scene.add(directionalLight);
        
        this.createGrid();
        
        window.addEventListener('resize', () => this.onWindowResize());
        window.addEventListener('mousemove', (e) => this.onMouseMove(e));
    }
    
    createGrid() {
        const gridHelper = new THREE.GridHelper(40, 20, 0x444444, 0x333333);
        gridHelper.position.y = 0;
        this.scene.add(gridHelper);
        
        const axesHelper = new THREE.AxesHelper(20);
        this.scene.add(axesHelper);
    }
    
    generateData() {
        this.data = [];
        
        const generators = {
            sales: () => {
                for (let i = 0; i < this.dataPoints; i++) {
                    this.data.push({
                        label: `产品${i + 1}`,
                        value: Math.random() * 100 + 20,
                        category: ['A', 'B', 'C', 'D'][Math.floor(Math.random() * 4)]
                    });
                }
            },
            traffic: () => {
                for (let i = 0; i < this.dataPoints; i++) {
                    this.data.push({
                        label: `页面${i + 1}`,
                        value: Math.random() * 1000 + 100,
                        category: ['首页', '产品', '关于', '联系'][Math.floor(Math.random() * 4)]
                    });
                }
            },
            performance: () => {
                for (let i = 0; i < this.dataPoints; i++) {
                    this.data.push({
                        label: `指标${i + 1}`,
                        value: Math.random() * 100,
                        category: ['CPU', '内存', '磁盘', '网络'][Math.floor(Math.random() * 4)]
                    });
                }
            },
            financial: () => {
                for (let i = 0; i < this.dataPoints; i++) {
                    this.data.push({
                        label: `项目${i + 1}`,
                        value: Math.random() * 50000 + 5000,
                        category: ['收入', '支出', '利润', '投资'][Math.floor(Math.random() * 4)]
                    });
                }
            }
        };
        
        generators[this.dataType]();
        this.updateInfo();
    }
    
    createChart() {
        this.clearChart();
        
        const creators = {
            bars: () => this.createBarChart(),
            pie: () => this.createPieChart(),
            scatter: () => this.createScatterChart(),
            surface: () => this.createSurfaceChart()
        };
        
        creators[this.chartType]();
    }
    
    createBarChart() {
        const cols = Math.ceil(Math.sqrt(this.dataPoints));
        const spacing = 2;
        const startX = -(cols - 1) * spacing / 2;
        const startZ = -(Math.ceil(this.dataPoints / cols) - 1) * spacing / 2;
        
        this.data.forEach((item, i) => {
            const col = i % cols;
            const row = Math.floor(i / cols);
            
            const height = (item.value / Math.max(...this.data.map(d => d.value))) * 15;
            
            const geometry = new THREE.BoxGeometry(1, height, 1);
            const color = this.getCategoryColor(item.category);
            const material = new THREE.MeshPhongMaterial({
                color: color,
                emissive: color,
                emissiveIntensity: 0.2
            });
            
            const bar = new THREE.Mesh(geometry, material);
            bar.position.set(
                startX + col * spacing,
                height / 2,
                startZ + row * spacing
            );
            bar.userData = item;
            bar.userData.targetHeight = height;
            bar.userData.baseY = height / 2;
            
            bar.scale.y = 0.01;
            
            this.objects.push(bar);
            this.scene.add(bar);
        });
    }
    
    createPieChart() {
        const total = this.data.reduce((sum, item) => sum + item.value, 0);
        let currentAngle = 0;
        
        const categories = [...new Set(this.data.map(d => d.category))];
        const categoryData = categories.map(cat => ({
            category: cat,
            value: this.data.filter(d => d.category === cat).reduce((sum, d) => sum + d.value, 0)
        }));
        
        categoryData.forEach((item, i) => {
            const angle = (item.value / total) * Math.PI * 2;
            
            const geometry = new THREE.CylinderGeometry(10, 10, 3, 32, 1, false, currentAngle, angle);
            const color = this.getCategoryColor(item.category);
            const material = new THREE.MeshPhongMaterial({
                color: color,
                emissive: color,
                emissiveIntensity: 0.2
            });
            
            const slice = new THREE.Mesh(geometry, material);
            slice.position.y = 1.5;
            slice.userData = item;
            
            this.objects.push(slice);
            this.scene.add(slice);
            
            currentAngle += angle;
        });
    }
    
    createScatterChart() {
        this.data.forEach((item, i) => {
            const x = (Math.random() - 0.5) * 30;
            const y = (item.value / Math.max(...this.data.map(d => d.value))) * 15;
            const z = (Math.random() - 0.5) * 30;
            
            const geometry = new THREE.SphereGeometry(0.5, 16, 16);
            const color = this.getCategoryColor(item.category);
            const material = new THREE.MeshPhongMaterial({
                color: color,
                emissive: color,
                emissiveIntensity: 0.3
            });
            
            const point = new THREE.Mesh(geometry, material);
            point.position.set(x, y, z);
            point.userData = item;
            point.userData.targetY = y;
            
            point.position.y = 0;
            
            this.objects.push(point);
            this.scene.add(point);
        });
    }
    
    createSurfaceChart() {
        const size = Math.ceil(Math.sqrt(this.dataPoints));
        const geometry = new THREE.PlaneGeometry(30, 30, size - 1, size - 1);
        
        const positions = geometry.attributes.position.array;
        const colors = new Float32Array(positions.length);
        
        for (let i = 0; i < positions.length / 3; i++) {
            const dataIndex = Math.min(i, this.data.length - 1);
            const height = (this.data[dataIndex].value / Math.max(...this.data.map(d => d.value))) * 10;
            positions[i * 3 + 2] = height;
            
            const color = new THREE.Color();
            color.setHSL(0.1 - height / 30, 0.8, 0.5);
            colors[i * 3] = color.r;
            colors[i * 3 + 1] = color.g;
            colors[i * 3 + 2] = color.b;
        }
        
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geometry.computeVertexNormals();
        
        const material = new THREE.MeshPhongMaterial({
            vertexColors: true,
            side: THREE.DoubleSide,
            shininess: 50
        });
        
        const surface = new THREE.Mesh(geometry, material);
        surface.rotation.x = -Math.PI / 2;
        surface.userData = { type: 'surface' };
        
        this.objects.push(surface);
        this.scene.add(surface);
    }
    
    getCategoryColor(category) {
        const colors = {
            'A': 0xff6b6b, 'B': 0x4ecdc4, 'C': 0xffe66d, 'D': 0x95e1d3,
            '首页': 0xff6b6b, '产品': 0x4ecdc4, '关于': 0xffe66d, '联系': 0x95e1d3,
            'CPU': 0xff6b6b, '内存': 0x4ecdc4, '磁盘': 0xffe66d, '网络': 0x95e1d3,
            '收入': 0x4ecdc4, '支出': 0xff6b6b, '利润': 0xffe66d, '投资': 0x95e1d3
        };
        
        return colors[category] || 0xff9800;
    }
    
    clearChart() {
        for (const obj of this.objects) {
            this.scene.remove(obj);
            obj.geometry.dispose();
            obj.material.dispose();
        }
        this.objects = [];
    }
    
    animateChart(time) {
        const animations = {
            grow: () => {
                this.objects.forEach((obj, i) => {
                    if (obj.userData.targetHeight !== undefined) {
                        const delay = i * 0.02;
                        const progress = Math.min(1, Math.max(0, time - delay));
                        obj.scale.y = progress;
                        obj.position.y = obj.userData.baseY * progress;
                    }
                    if (obj.userData.targetY !== undefined) {
                        const delay = i * 0.02;
                        const progress = Math.min(1, Math.max(0, time - delay));
                        obj.position.y = obj.userData.targetY * progress;
                    }
                });
            },
            wave: () => {
                this.objects.forEach((obj, i) => {
                    if (obj.userData.targetHeight !== undefined) {
                        const wave = Math.sin(time * 2 + i * 0.3) * 0.1 + 1;
                        obj.scale.y = wave;
                        obj.position.y = obj.userData.baseY * wave;
                    }
                });
            },
            rotate: () => {
                this.objects.forEach((obj) => {
                    obj.rotation.y = time * 0.5;
                });
            },
            pulse: () => {
                this.objects.forEach((obj, i) => {
                    const pulse = Math.sin(time * 3 + i * 0.5) * 0.2 + 1;
                    obj.scale.setScalar(pulse);
                });
            }
        };
        
        animations[this.animation]();
    }
    
    setupEventListeners() {
        document.getElementById('dataType').addEventListener('change', (e) => {
            this.dataType = e.target.value;
            this.generateData();
            this.createChart();
        });
        
        document.getElementById('chartType').addEventListener('change', (e) => {
            this.chartType = e.target.value;
            this.createChart();
        });
        
        document.getElementById('animation').addEventListener('change', (e) => {
            this.animation = e.target.value;
        });
        
        document.getElementById('dataPoints').addEventListener('input', (e) => {
            this.dataPoints = parseInt(e.target.value);
        });
        
        document.getElementById('dataPoints').addEventListener('change', () => {
            this.generateData();
            this.createChart();
        });
        
        document.getElementById('refreshBtn').addEventListener('click', () => {
            this.generateData();
            this.createChart();
        });

        document.getElementById('exportImageBtn').addEventListener('click', () => {
            this.exportHighResImage();
        });

        document.getElementById('exportVideoBtn').addEventListener('click', () => {
            this.toggleRecording();
        });

        document.getElementById('saveConfigBtn').addEventListener('click', () => {
            this.saveConfig();
        });

        document.getElementById('loadConfigBtn').addEventListener('click', () => {
            this.loadConfig();
        });

        document.getElementById('shareLinkBtn').addEventListener('click', () => {
            this.generateShareLink();
        });
    }

    showToast(message, duration = 3000) {
        const toast = document.getElementById('toast');
        toast.textContent = message;
        toast.classList.remove('hidden');
        setTimeout(() => {
            toast.classList.add('hidden');
        }, duration);
    }

    exportHighResImage() {
        const originalPixelRatio = this.renderer.getPixelRatio();
        this.renderer.setPixelRatio(4);
        
        const originalSize = {
            width: this.renderer.domElement.width,
            height: this.renderer.domElement.height
        };
        
        const size = 3840;
        this.camera.aspect = 1;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(size, size, false);
        this.renderer.render(this.scene, this.camera);
        
        const link = document.createElement('a');
        link.download = `3d-visualization-${Date.now()}.png`;
        link.href = this.renderer.domElement.toDataURL('image/png', 1.0);
        link.click();
        
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setPixelRatio(originalPixelRatio);
        this.renderer.setSize(originalSize.width / originalPixelRatio, originalSize.height / originalPixelRatio, false);
        
        this.showToast('✅ 高清图片已导出！');
    }

    toggleRecording() {
        if (this.isRecording) {
            this.stopRecording();
        } else {
            this.startRecording();
        }
    }

    startRecording() {
        const stream = this.renderer.domElement.captureStream(30);
        this.mediaRecorder = new MediaRecorder(stream, {
            mimeType: 'video/webm;codecs=vp9',
            videoBitsPerSecond: 8000000
        });

        this.recordedChunks = [];
        
        this.mediaRecorder.ondataavailable = (e) => {
            if (e.data.size > 0) {
                this.recordedChunks.push(e.data);
            }
        };

        this.mediaRecorder.onstop = () => {
            const blob = new Blob(this.recordedChunks, { type: 'video/webm' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.download = `3d-visualization-${Date.now()}.webm`;
            link.href = url;
            link.click();
            URL.revokeObjectURL(url);
            this.showToast('✅ 视频已导出！');
        };

        this.mediaRecorder.start(100);
        this.isRecording = true;
        this.recordingStartTime = Date.now();
        
        document.getElementById('exportVideoBtn').textContent = '停止录制';
        document.getElementById('exportVideoBtn').classList.add('btn-recording');
        document.getElementById('recordingIndicator').classList.remove('hidden');
        
        this.recordingInterval = setInterval(() => {
            const elapsed = Math.floor((Date.now() - this.recordingStartTime) / 1000);
            const minutes = Math.floor(elapsed / 60).toString().padStart(2, '0');
            const seconds = (elapsed % 60).toString().padStart(2, '0');
            document.getElementById('recordingTime').textContent = `${minutes}:${seconds}`;
        }, 1000);

        this.showToast('🎥 开始录制视频...');
    }

    stopRecording() {
        if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
            this.mediaRecorder.stop();
        }
        
        this.isRecording = false;
        clearInterval(this.recordingInterval);
        
        document.getElementById('exportVideoBtn').textContent = '录制视频';
        document.getElementById('exportVideoBtn').classList.remove('btn-recording');
        document.getElementById('recordingIndicator').classList.add('hidden');
    }

    getCurrentConfig() {
        return {
            dataType: this.dataType,
            chartType: this.chartType,
            animation: this.animation,
            dataPoints: this.dataPoints,
            camera: {
                x: this.camera.position.x,
                y: this.camera.position.y,
                z: this.camera.position.z
            },
            timestamp: Date.now()
        };
    }

    applyConfig(config) {
        this.dataType = config.dataType || 'sales';
        this.chartType = config.chartType || 'bars';
        this.animation = config.animation || 'grow';
        this.dataPoints = config.dataPoints || 30;

        document.getElementById('dataType').value = this.dataType;
        document.getElementById('chartType').value = this.chartType;
        document.getElementById('animation').value = this.animation;
        document.getElementById('dataPoints').value = this.dataPoints;

        if (config.camera) {
            this.camera.position.set(
                config.camera.x,
                config.camera.y,
                config.camera.z
            );
        }

        this.generateData();
        this.createChart();
    }

    saveConfig() {
        const config = this.getCurrentConfig();
        localStorage.setItem('3d-dashboard-config', JSON.stringify(config));
        this.showToast('💾 配置已保存到本地！');
    }

    loadConfig() {
        const saved = localStorage.getItem('3d-dashboard-config');
        if (saved) {
            const config = JSON.parse(saved);
            this.applyConfig(config);
            this.showToast('📂 配置已加载！');
        } else {
            this.showToast('❌ 没有找到保存的配置');
        }
    }

    generateShareLink() {
        const config = this.getCurrentConfig();
        const encoded = btoa(encodeURIComponent(JSON.stringify(config)));
        const shareURL = `${window.location.origin}${window.location.pathname}?config=${encoded}`;
        
        navigator.clipboard.writeText(shareURL).then(() => {
            this.showToast('🔗 分享链接已复制到剪贴板！');
        }).catch(() => {
            this.createShareModal(shareURL);
        });
    }

    createShareModal(url) {
        const modal = document.createElement('div');
        modal.id = 'shareModal';
        modal.innerHTML = `
            <div class="modal-content">
                <h3>🔗 分享链接</h3>
                <p style="color: #aaa; font-size: 12px; margin-bottom: 10px;">复制以下链接分享您的可视化场景：</p>
                <input type="text" value="${url}" readonly id="shareURLInput">
                <div class="modal-buttons">
                    <button class="btn btn-primary" id="copyShareBtn">复制链接</button>
                    <button class="btn btn-secondary" id="closeModalBtn">关闭</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        document.getElementById('copyShareBtn').addEventListener('click', () => {
            document.getElementById('shareURLInput').select();
            document.execCommand('copy');
            this.showToast('✅ 链接已复制！');
            document.body.removeChild(modal);
        });

        document.getElementById('closeModalBtn').addEventListener('click', () => {
            document.body.removeChild(modal);
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                document.body.removeChild(modal);
            }
        });
    }

    loadConfigFromURL() {
        const params = new URLSearchParams(window.location.search);
        const configParam = params.get('config');
        
        if (configParam) {
            try {
                const config = JSON.parse(decodeURIComponent(atob(configParam)));
                setTimeout(() => {
                    this.applyConfig(config);
                    this.showToast('🔗 已从分享链接加载配置！');
                }, 500);
            } catch (e) {
                console.error('Failed to load config from URL:', e);
            }
        }
    }
    
    onMouseMove(event) {
        this.mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
        this.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
        
        this.raycaster.setFromCamera(this.mouse, this.camera);
        const intersects = this.raycaster.intersectObjects(this.objects);
        
        const tooltip = document.getElementById('tooltip');
        
        if (intersects.length > 0 && intersects[0].object.userData.label) {
            const data = intersects[0].object.userData;
            tooltip.style.display = 'block';
            tooltip.style.left = event.clientX + 15 + 'px';
            tooltip.style.top = event.clientY + 15 + 'px';
            tooltip.innerHTML = `
                <div class="label">${data.label}</div>
                <div class="value">数值: ${data.value.toFixed(2)}</div>
                <div class="value">分类: ${data.category}</div>
            `;
        } else {
            tooltip.style.display = 'none';
        }
    }
    
    updateInfo() {
        document.getElementById('dataInfo').textContent = `数据: ${this.data.length}`;
    }
    
    updateFPS() {
        this.frameCount++;
        const currentTime = performance.now();
        
        if (currentTime - this.lastTime >= 1000) {
            document.getElementById('fps').textContent = `FPS: ${this.frameCount}`;
            this.frameCount = 0;
            this.lastTime = currentTime;
        }
    }
    
    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }
    
    animate() {
        requestAnimationFrame(() => this.animate());
        
        const time = this.clock.getElapsedTime();
        
        this.animateChart(time);
        this.controls.update();
        this.updateFPS();
        
        this.renderer.render(this.scene, this.camera);
    }
}

new DataDashboard();
