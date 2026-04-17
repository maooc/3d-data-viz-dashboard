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
        
        this.init();
        this.loadFromURL();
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
            this.exportImage();
        });
        
        document.getElementById('exportVideoBtn').addEventListener('click', () => {
            this.toggleVideoRecording();
        });
        
        document.getElementById('saveConfigBtn').addEventListener('click', () => {
            this.saveConfig();
        });
        
        document.getElementById('loadConfigBtn').addEventListener('click', () => {
            document.getElementById('configFileInput').click();
        });
        
        document.getElementById('configFileInput').addEventListener('change', (e) => {
            this.loadConfig(e);
        });
        
        document.getElementById('shareLinkBtn').addEventListener('click', () => {
            this.generateShareLink();
        });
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
    
    showNotification(message, type = 'info') {
        const notification = document.getElementById('notification');
        notification.textContent = message;
        notification.className = 'show ' + type;
        
        setTimeout(() => {
            notification.className = '';
        }, 3000);
    }
    
    exportImage() {
        this.renderer.render(this.scene, this.camera);
        
        const link = document.createElement('a');
        link.download = `3d-dashboard-${Date.now()}.png`;
        link.href = this.renderer.domElement.toDataURL('image/png', 1.0);
        link.click();
        
        this.showNotification('高清图片已导出！', 'success');
    }
    
    toggleVideoRecording() {
        if (this.isRecording) {
            this.stopVideoRecording();
        } else {
            this.startVideoRecording();
        }
    }
    
    startVideoRecording() {
        const canvas = this.renderer.domElement;
        const stream = canvas.captureStream(30);
        
        this.recordedChunks = [];
        
        const options = { mimeType: 'video/webm;codecs=vp9' };
        if (!MediaRecorder.isTypeSupported(options.mimeType)) {
            options.mimeType = 'video/webm';
        }
        
        this.mediaRecorder = new MediaRecorder(stream, options);
        
        this.mediaRecorder.ondataavailable = (event) => {
            if (event.data.size > 0) {
                this.recordedChunks.push(event.data);
            }
        };
        
        this.mediaRecorder.onstop = () => {
            const blob = new Blob(this.recordedChunks, { type: 'video/webm' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.download = `3d-dashboard-${Date.now()}.webm`;
            link.href = url;
            link.click();
            URL.revokeObjectURL(url);
            
            this.showNotification('视频已导出！', 'success');
        };
        
        this.mediaRecorder.start();
        this.isRecording = true;
        
        const btn = document.getElementById('exportVideoBtn');
        btn.textContent = '停止录制';
        btn.style.background = 'linear-gradient(135deg, #ff6b6b 0%, #ee5a5a 100%)';
        
        this.showNotification('开始录制视频（5秒后自动停止）...', 'info');
        
        setTimeout(() => {
            if (this.isRecording) {
                this.stopVideoRecording();
            }
        }, 5000);
    }
    
    stopVideoRecording() {
        if (this.mediaRecorder && this.isRecording) {
            this.mediaRecorder.stop();
            this.isRecording = false;
            
            const btn = document.getElementById('exportVideoBtn');
            btn.textContent = '录制视频 (5秒)';
            btn.style.background = '';
        }
    }
    
    getConfig() {
        return {
            dataType: this.dataType,
            chartType: this.chartType,
            animation: this.animation,
            dataPoints: this.dataPoints,
            camera: {
                position: {
                    x: this.camera.position.x,
                    y: this.camera.position.y,
                    z: this.camera.position.z
                }
            },
            controls: {
                target: {
                    x: this.controls.target.x,
                    y: this.controls.target.y,
                    z: this.controls.target.z
                }
            },
            timestamp: Date.now()
        };
    }
    
    applyConfig(config) {
        if (config.dataType) {
            this.dataType = config.dataType;
            document.getElementById('dataType').value = config.dataType;
        }
        if (config.chartType) {
            this.chartType = config.chartType;
            document.getElementById('chartType').value = config.chartType;
        }
        if (config.animation) {
            this.animation = config.animation;
            document.getElementById('animation').value = config.animation;
        }
        if (config.dataPoints) {
            this.dataPoints = config.dataPoints;
            document.getElementById('dataPoints').value = config.dataPoints;
        }
        if (config.camera && config.camera.position) {
            this.camera.position.set(
                config.camera.position.x,
                config.camera.position.y,
                config.camera.position.z
            );
        }
        if (config.controls && config.controls.target) {
            this.controls.target.set(
                config.controls.target.x,
                config.controls.target.y,
                config.controls.target.z
            );
        }
        
        this.generateData();
        this.createChart();
    }
    
    saveConfig() {
        const config = this.getConfig();
        const json = JSON.stringify(config, null, 2);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        
        const link = document.createElement('a');
        link.download = `3d-dashboard-config-${Date.now()}.json`;
        link.href = url;
        link.click();
        
        URL.revokeObjectURL(url);
        this.showNotification('配置已保存！', 'success');
    }
    
    loadConfig(event) {
        const file = event.target.files[0];
        if (!file) return;
        
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const config = JSON.parse(e.target.result);
                this.applyConfig(config);
                this.showNotification('配置已加载！', 'success');
            } catch (error) {
                this.showNotification('配置文件格式错误！', 'error');
            }
        };
        reader.readAsText(file);
        
        event.target.value = '';
    }
    
    generateShareLink() {
        const config = this.getConfig();
        const encoded = btoa(JSON.stringify(config));
        const url = `${window.location.origin}${window.location.pathname}?config=${encoded}`;
        
        navigator.clipboard.writeText(url).then(() => {
            this.showNotification('分享链接已复制到剪贴板！', 'success');
        }).catch(() => {
            const textarea = document.createElement('textarea');
            textarea.value = url;
            document.body.appendChild(textarea);
            textarea.select();
            document.execCommand('copy');
            document.body.removeChild(textarea);
            this.showNotification('分享链接已复制到剪贴板！', 'success');
        });
    }
    
    loadFromURL() {
        const params = new URLSearchParams(window.location.search);
        const configParam = params.get('config');
        
        if (configParam) {
            try {
                const config = JSON.parse(atob(configParam));
                this.applyConfig(config);
                this.showNotification('已加载分享的场景配置！', 'success');
            } catch (error) {
                console.error('Failed to load config from URL:', error);
            }
        }
    }
}

new DataDashboard();
