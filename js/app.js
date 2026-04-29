const { createApp, ref, computed, watch, onMounted, nextTick } = Vue;

createApp({
    setup() {
        // ========== 响应式状态 ==========
        const baseAmount = ref(0);
        const period = ref('year');
        const periodAmount = ref(20000);
        const durationMonths = ref(120);
        const annualReturn = ref(12);
        const chartCanvas = ref(null);
        let chartInstance = null;

        // 数据集可见性控制
        const chartDatasets = ref([
            { label: '累计投入', key: 'invested', color: '#b3b3b3', visible: true },
            { label: '资产市值', key: 'value', color: '#1DB954', visible: true },
            { label: '累计收益', key: 'profit', color: '#e8ac30', visible: true }
        ]);

        // ========== 计算属性 ==========
        const periodText = computed(() => {
            const map = { day: '天', week: '周', month: '月', year: '年' };
            return map[period.value] || '天';
        });

        // 计算定投次数
        const investmentCount = computed(() => {
            const periodsPerMonth = {
                day: 30,
                week: 4.33,
                month: 1,
                year: 1 / 12
            };
            return Math.ceil(durationMonths.value * (periodsPerMonth[period.value] || 30));
        });

        // 累计定投金额（不含底仓）
        const totalPeriodInvestment = computed(() => {
            return investmentCount.value * Math.max(0, periodAmount.value);
        });

        // 总投入金额（含底仓）
        const totalInvested = computed(() => {
            return baseAmount.value + totalPeriodInvestment.value;
        });

        // 模拟定投数据生成（纯复利计算）
        const simulationData = computed(() => {
            const labels = [];
            const investedData = [];
            const valueData = [];
            const profitData = [];

            const base = baseAmount.value;
            let currentInvested = base;   // 累计总投入
            let currentValue = base;      // 当前总市值
            const n = investmentCount.value;

            if (n <= 0) {
                return { labels: [], invested: [], value: [], profit: [] };
            }

            // 根据周期计算每期收益率
            const periodsPerYear = { day: 365, week: 52, month: 12, year: 1 };
            const periodRate = annualReturn.value / 100 / (periodsPerYear[period.value] || 1);

            for (let i = 0; i < n; i++) {
                if (i === 0) {
                    // 第1期：底仓不产生收益，只加入本期定投本金
                    const investThisPeriod = Math.max(0, periodAmount.value);
                    currentValue += investThisPeriod;
                    currentInvested += investThisPeriod;
                } else {
                    // 第2期起：全部资产（含底仓）参与复利增值，再加入新定投
                    currentValue *= (1 + periodRate);
                    const investThisPeriod = Math.max(0, periodAmount.value);
                    currentValue += investThisPeriod;
                    currentInvested += investThisPeriod;
                }

                const profit = currentValue - currentInvested;

                investedData.push(Math.round(currentInvested * 100) / 100);
                valueData.push(Math.round(currentValue * 100) / 100);
                profitData.push(Math.round(profit * 100) / 100);

                // 标签
                if (period.value === 'day') {
                    labels.push(`第${i + 1}天`);
                } else if (period.value === 'week') {
                    labels.push(`第${i + 1}周`);
                } else if (period.value === 'month') {
                    labels.push(`第${i + 1}月`);
                } else {
                    labels.push(`第${i + 1}年`);
                }
            }

            return {
                labels,
                invested: investedData,
                value: valueData,
                profit: profitData
            };
        });

        // 当前价值
        const currentValue = computed(() => {
            const data = simulationData.value.value;
            return data.length > 0 ? data[data.length - 1] : baseAmount.value;
        });

        // 总收益率
        const totalReturn = computed(() => {
            if (totalInvested.value === 0) return 0;
            return ((currentValue.value - totalInvested.value) / totalInvested.value) * 100;
        });

        // 最大/最小值
        const maxValue = computed(() => {
            const data = simulationData.value.value;
            return data.length > 0 ? Math.max(...data) : 0;
        });

        const minValue = computed(() => {
            const data = simulationData.value.value;
            return data.length > 0 ? Math.min(...data) : 0;
        });

        // ========== 方法 ==========
        const formatCurrency = (value) => {
            if (value >= 10000) {
                return `¥${(value / 10000).toFixed(2)}万`;
            }
            return `¥${value.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        };

        const toggleDataset = (item) => {
            item.visible = !item.visible;
            updateChart();
        };

        // 创建/更新图表
        const updateChart = () => {
            if (!chartCanvas.value) return;
            
            const ctx = chartCanvas.value.getContext('2d');
            const data = simulationData.value;

            // 全局禁用所有数据点显示（含hover）
            Chart.defaults.elements.point.radius = 0;
            Chart.defaults.elements.point.hoverRadius = 0;
            Chart.defaults.elements.point.hitRadius = 8;

            if (!chartInstance) {
                // 首次创建图表
                chartInstance = new Chart(ctx, {
                    type: 'line',
                    data: {
                        labels: data.labels,
                        datasets: [
                            {
                                label: '累计投入',
                                data: data.invested,
                                borderColor: '#b3b3b3',
                                backgroundColor: 'rgba(179, 179, 179, 0.08)',
                                borderWidth: 2,
                                fill: false,
                                tension: 0.3,
                                pointRadius: 0,
                                pointHoverRadius: 0,
                                pointHitRadius: 8,
                                pointStyle: false
                            },
                            {
                                label: '资产市值',
                                data: data.value,
                                borderColor: '#1DB954',
                                backgroundColor: 'rgba(29, 185, 84, 0.12)',
                                borderWidth: 2.5,
                                fill: true,
                                tension: 0.35,
                                pointRadius: 0,
                                pointHoverRadius: 0,
                                pointHitRadius: 8,
                                pointStyle: false
                            },
                            {
                                label: '累计收益',
                                data: data.profit,
                                borderColor: '#e8ac30',
                                backgroundColor: 'rgba(232, 172, 48, 0.1)',
                                borderWidth: 2,
                                borderDash: [6, 3],
                                fill: false,
                                tension: 0.3,
                                pointRadius: 0,
                                pointHoverRadius: 0,
                                pointHitRadius: 8,
                                pointStyle: false
                            }
                        ]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        drawActiveElementsOnTop: false,
                        interaction: {
                            mode: 'index',
                            intersect: false
                        },
                        plugins: {
                            legend: {
                                display: false // 使用自定义图例按钮
                            },
                            tooltip: {
                                enabled: true,
                                backgroundColor: 'rgba(24, 24, 24, 0.96)',
                                titleColor: '#ffffff',
                                bodyColor: '#b3b3b3',
                                borderColor: 'rgba(255, 255, 255, 0.1)',
                                borderWidth: 1,
                                cornerRadius: 8,
                                padding: 14,
                                displayColors: true,
                                callbacks: {
                                    label: function(context) {
                                        return ` ${context.dataset.label}: ¥${context.parsed.y.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}`;
                                    }
                                }
                            }
                        },
                        scales: {
                            x: {
                                grid: {
                                    color: 'rgba(255, 255, 255, 0.04)',
                                    drawBorder: false
                                },
                                ticks: {
                                    color: '#6a6a6a',
                                    font: { size: 11 },
                                    maxTicksLimit: 10,
                                    maxRotation: 0
                                }
                            },
                            y: {
                                grid: {
                                    color: 'rgba(255, 255, 255, 0.04)',
                                    drawBorder: false
                                },
                                ticks: {
                                    color: '#6a6a6a',
                                    font: { size: 11 },
                                    callback: function(value) {
                                        if (value >= 10000) {
                                            return '¥' + (value / 10000).toFixed(1) + '万';
                                        }
                                        return '¥' + value.toLocaleString();
                                    }
                                }
                            }
                        },
                        animation: {
                            duration: 500,
                            easing: 'easeOutQuart'
                        }
                    }
                });
            } else {
                // 更新已有图表
                chartInstance.data.labels = data.labels;
                
                // 更新每个数据集的可见性和数据
                const datasetMap = { invested: 0, value: 1, profit: 2 };
                chartDatasets.value.forEach(item => {
                    const idx = datasetMap[item.key];
                    if (idx !== undefined && chartInstance.data.datasets[idx]) {
                        chartInstance.data.datasets[idx].data = data[item.key];
                        chartInstance.data.datasets[idx].hidden = !item.visible;
                    }
                });

                chartInstance.update('active');
            }
        };

        // 监听所有参数变化，实时更新图表
        watch(
            [baseAmount, period, periodAmount, durationMonths, annualReturn],
            () => {
                nextTick(updateChart);
            },
            { deep: true }
        );

        // 生命周期
        onMounted(() => {
            nextTick(updateChart);
        });

        // ========== 暴露给模板 ==========
        return {
            // 状态
            baseAmount,
            period,
            periodAmount,
            durationMonths,
            annualReturn,
            chartCanvas,
            chartDatasets,

            // 计算属性
            periodText,
            investmentCount,
            totalPeriodInvestment,
            totalInvested,
            currentValue,
            totalReturn,
            maxValue,
            minValue,

            // 方法
            formatCurrency,
            toggleDataset
        };
    }
}).mount('#app');
