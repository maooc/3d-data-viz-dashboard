export class SceneManager {
    constructor() {
        this.storageKey = '3d-viz-scenes';
    }

    // 获取当前场景配置
    getCurrentConfig(dataDashboard) {
        return {
            version: '1.0',
            timestamp: Date.now(),
            camera: {
                position: {
                    x: dataDashboard.camera.position.x,
                    y: dataDashboard.camera.position.y,
                    z: dataDashboard.camera.position.z
                },
                target: {
                    x: dataDashboard.controls.target.x,
                    y: dataDashboard.controls.target.y,
                    z: dataDashboard.controls.target.z
                }
            },
            settings: {
                dataType: dataDashboard.dataType,
                chartType: dataDashboard.chartType,
                animation: dataDashboard.animation,
                dataPoints: dataDashboard.dataPoints
            },
            data: dataDashboard.data
        };
    }

    // 保存场景配置
    saveScene(name, dataDashboard) {
        const config = this.getCurrentConfig(dataDashboard);
        config.name = name;

        const scenes = this.getAllScenes();
        const existingIndex = scenes.findIndex(s => s.name === name);

        if (existingIndex >= 0) {
            scenes[existingIndex] = config;
        } else {
            scenes.push(config);
        }

        localStorage.setItem(this.storageKey, JSON.stringify(scenes));

        return {
            success: true,
            name,
            timestamp: config.timestamp
        };
    }

    // 加载场景配置
    loadScene(name, dataDashboard) {
        const scenes = this.getAllScenes();
        const config = scenes.find(s => s.name === name);

        if (!config) {
            return { success: false, error: '场景不存在' };
        }

        this.applyConfig(config, dataDashboard);

        return {
            success: true,
            name,
            config
        };
    }

    // 应用配置到仪表盘
    applyConfig(config, dataDashboard) {
        // 恢复相机位置和视角
        if (config.camera) {
            dataDashboard.camera.position.set(
                config.camera.position.x,
                config.camera.position.y,
                config.camera.position.z
            );
            dataDashboard.controls.target.set(
                config.camera.target.x,
                config.camera.target.y,
                config.camera.target.z
            );
            dataDashboard.controls.update();
        }

        // 恢复设置
        if (config.settings) {
            dataDashboard.dataType = config.settings.dataType || 'sales';
            dataDashboard.chartType = config.settings.chartType || 'bars';
            dataDashboard.animation = config.settings.animation || 'grow';
            dataDashboard.dataPoints = config.settings.dataPoints || 30;

            // 更新 UI
            const dataTypeSelect = document.getElementById('dataType');
            const chartTypeSelect = document.getElementById('chartType');
            const animationSelect = document.getElementById('animation');
            const dataPointsInput = document.getElementById('dataPoints');

            if (dataTypeSelect) dataTypeSelect.value = dataDashboard.dataType;
            if (chartTypeSelect) chartTypeSelect.value = dataDashboard.chartType;
            if (animationSelect) animationSelect.value = dataDashboard.animation;
            if (dataPointsInput) dataPointsInput.value = dataDashboard.dataPoints;
        }

        // 恢复数据
        if (config.data && config.data.length > 0) {
            dataDashboard.data = config.data;
        } else {
            dataDashboard.generateData();
        }

        // 重新创建图表
        dataDashboard.createChart();
        dataDashboard.updateInfo();
    }

    // 获取所有保存的场景
    getAllScenes() {
        try {
            const stored = localStorage.getItem(this.storageKey);
            return stored ? JSON.parse(stored) : [];
        } catch (e) {
            return [];
        }
    }

    // 删除场景
    deleteScene(name) {
        const scenes = this.getAllScenes();
        const filtered = scenes.filter(s => s.name !== name);
        localStorage.setItem(this.storageKey, JSON.stringify(filtered));

        return {
            success: true,
            deleted: scenes.length - filtered.length
        };
    }

    // 导出场景为文件
    exportSceneToFile(name, dataDashboard) {
        const config = this.getCurrentConfig(dataDashboard);
        config.name = name;

        const blob = new Blob([JSON.stringify(config, null, 2)], {
            type: 'application/json'
        });

        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `3d-viz-scene-${name}.json`;
        link.click();
        URL.revokeObjectURL(url);

        return { success: true };
    }

    // 从文件导入场景
    importSceneFromFile(file, dataDashboard) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();

            reader.onload = (event) => {
                try {
                    const config = JSON.parse(event.target.result);

                    if (!config.version || !config.settings) {
                        reject(new Error('无效的场景文件'));
                        return;
                    }

                    this.applyConfig(config, dataDashboard);

                    resolve({
                        success: true,
                        name: config.name || '导入的场景',
                        config
                    });
                } catch (e) {
                    reject(new Error('解析场景文件失败: ' + e.message));
                }
            };

            reader.onerror = () => {
                reject(new Error('读取文件失败'));
            };

            reader.readAsText(file);
        });
    }

    // 生成分享链接（使用 URL hash 存储配置）
    generateShareLink(dataDashboard) {
        const config = this.getCurrentConfig(dataDashboard);

        // 压缩配置数据
        const compressed = this.compressConfig(config);
        // 使用 encodeURIComponent 和 unescape 处理 Unicode 字符
        const jsonStr = JSON.stringify(compressed);
        const base64 = btoa(encodeURIComponent(jsonStr).replace(/%([0-9A-F]{2})/g,
            function toSolidBytes(match, p1) {
                return String.fromCharCode('0x' + p1);
            }));

        // 生成链接
        const url = new URL(window.location.href);
        url.hash = 'scene=' + encodeURIComponent(base64);

        return {
            success: true,
            url: url.toString()
        };
    }

    // 从分享链接加载
    loadFromShareLink(hash, dataDashboard) {
        try {
            if (!hash || !hash.includes('scene=')) {
                return { success: false, error: '无效的分享链接' };
            }

            const base64 = decodeURIComponent(hash.replace('#scene=', ''));
            // 解码 Unicode 字符
            const jsonStr = decodeURIComponent(atob(base64).split('').map(function(c) {
                return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
            }).join(''));
            const compressed = JSON.parse(jsonStr);
            const config = this.decompressConfig(compressed);

            this.applyConfig(config, dataDashboard);

            return {
                success: true,
                config
            };
        } catch (e) {
            return {
                success: false,
                error: '解析分享链接失败: ' + e.message
            };
        }
    }

    // 压缩配置（减少 URL 长度）
    compressConfig(config) {
        return {
            v: config.version,
            t: config.timestamp,
            cam: {
                p: [config.camera.position.x, config.camera.position.y, config.camera.position.z],
                t: [config.camera.target.x, config.camera.target.y, config.camera.target.z]
            },
            s: {
                dt: config.settings.dataType,
                ct: config.settings.chartType,
                a: config.settings.animation,
                dp: config.settings.dataPoints
            },
            d: config.data.map(item => ({
                l: item.label,
                v: Math.round(item.value * 100) / 100,
                c: item.category
            }))
        };
    }

    // 解压配置
    decompressConfig(compressed) {
        return {
            version: compressed.v,
            timestamp: compressed.t,
            camera: {
                position: {
                    x: compressed.cam.p[0],
                    y: compressed.cam.p[1],
                    z: compressed.cam.p[2]
                },
                target: {
                    x: compressed.cam.t[0],
                    y: compressed.cam.t[1],
                    z: compressed.cam.t[2]
                }
            },
            settings: {
                dataType: compressed.s.dt,
                chartType: compressed.s.ct,
                animation: compressed.s.a,
                dataPoints: compressed.s.dp
            },
            data: compressed.d.map(item => ({
                label: item.l,
                value: item.v,
                category: item.c
            }))
        };
    }
}
