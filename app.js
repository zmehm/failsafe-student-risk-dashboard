let distChart = null;
let trendChart = null;

// ==========================================
// VIEW NAVIGATION & TAB CHANGING
// ==========================================
const btnSingle = document.getElementById('navSingle');
const btnBatch = document.getElementById('navBatch');
const viewSingle = document.getElementById('singleView');
const viewBatch = document.getElementById('batchView');

btnSingle.addEventListener('click', () => {
    btnSingle.classList.add('active'); btnBatch.classList.remove('active');
    viewSingle.classList.add('active'); viewBatch.classList.remove('active');
});

btnBatch.addEventListener('click', () => {
    btnBatch.classList.add('active'); btnSingle.classList.remove('active');
    viewBatch.classList.add('active'); viewSingle.classList.remove('active');
    updateRosterAndCharts(); 
});

// ==========================================
// DUAL CHART GENERATOR
// ==========================================
function renderCharts(lowCount, medCount, highCount, trends) {
    const ctxDist = document.getElementById('riskDistributionChart').getContext('2d');
    if (distChart) distChart.destroy();
    distChart = new Chart(ctxDist, {
        type: 'doughnut',
        data: {
            labels: ['Low Risk', 'Medium Risk', 'High Risk'],
            datasets: [{
                data: [lowCount, medCount, highCount],
                backgroundColor: ['#3fb950', '#db6d28', '#f85149'],
                borderColor: '#161b22', borderWidth: 2
            }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: '#c9d1d9' } } } }
    });

    const ctxTrend = document.getElementById('semesterTrendChart').getContext('2d');
    if (trendChart) trendChart.destroy();
    trendChart = new Chart(ctxTrend, {
        type: 'line',
        data: {
            labels: ['Period G1', 'Period G2', 'Predicted Final G3'],
            datasets: [{
                label: 'Batch Trajectory Profile',
                data: [trends.g1_avg, trends.g2_avg, trends.g3_pred_avg],
                borderColor: '#58a6ff', backgroundColor: 'rgba(88, 166, 255, 0.1)',
                tension: 0.2, fill: true, borderWidth: 3
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            scales: {
                y: { min: 0, max: 20, grid: { color: '#30363d' }, ticks: { color: '#8b949e' } },
                x: { grid: { color: '#30363d' }, ticks: { color: '#8b949e' } }
            },
            plugins: { legend: { labels: { color: '#c9d1d9' } } }
        }
    });
}

// ==========================================
// DATA SYNC LOGIC
// ==========================================
async function updateRosterAndCharts() {
    try {
        const resStudents = await fetch('/api/students');
        const students = await resStudents.json();

        const resTrends = await fetch('/api/trends');
        const trends = await resTrends.json();

        const tbody = document.getElementById('rosterBody');
        tbody.innerHTML = '';

        if (students.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 2rem;">No data registered in tracking registry system yet.</td></tr>`;
            return;
        }

        let low = 0, med = 0, high = 0;

        students.forEach(s => {
            if (s.status === "Low Risk") low++;
            else if (s.status === "Medium Risk") med++;
            else if (s.status === "High Risk") high++;

            const actionBtn = s.intervention_applied 
                ? `<button class="btn-table-action applied">✔ Deployed</button>`
                : `<button class="btn-table-action" onclick="triggerApplyIntervention(${s.id})">Mark Actioned</button>`;

            const items = s.interventions.map(i => `<li>${i}</li>`).join('');

            tbody.innerHTML += `
                <tr>
                    <td><strong>${s.name}</strong></td>
                    <td>${s.g1}</td>
                    <td>${s.g2}</td>
                    <td><span style="color:#58a6ff; font-weight:bold">${s.predicted_g3}</span></td>
                    <td><span class="badge bg-${s.status.replace(" ", "")}">${s.status}</span></td>
                    <td><ul class="text-ul-list">${items}</ul></td>
                    <td>${actionBtn}</td>
                </tr>
            `;
        });

        document.getElementById('batchVisuals').style.display = 'block';
        document.getElementById('batchSummaryText').innerHTML = `🟢 Low Risk: ${low} | 🟠 Medium Risk: ${med} | 🔴 High Risk: ${high}`;
        
        renderCharts(low, med, high, trends);
    } catch (err) {
        console.error("Error refreshing dashboard roster view profiles:", err);
    }
}

window.triggerApplyIntervention = async function(id) {
    try {
        const res = await fetch(`/api/students/${id}/apply-intervention`, { method: 'POST' });
        if (res.ok) updateRosterAndCharts();
    } catch (err) {
        alert("State tracking execution modification crash error.");
    }
}

// ==========================================
// PREDICT FORM HANDLER
// ==========================================
document.getElementById('studentForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
        name: document.getElementById('name').value,
        g1: parseFloat(document.getElementById('g1').value),
        g2: parseFloat(document.getElementById('g2').value),
        absences: parseInt(document.getElementById('absences').value),
        walc: parseInt(document.getElementById('walc').value)
    };

    try {
        const response = await fetch('/api/predict', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await response.json();

        document.getElementById('resName').innerText = data.name;
        document.getElementById('resG3').innerText = `${data.predicted_g3} / 20`;
        const statusBadge = document.getElementById('resStatus');
        statusBadge.innerText = data.status;
        statusBadge.className = `badge bg-${data.status.replace(" ", "")}`;

        const shapContainer = document.getElementById('shapBars');
        shapContainer.innerHTML = '';
        Object.entries(data.explanations).forEach(([feature, weight]) => {
            shapContainer.innerHTML += `
                <div class="shap-bar-wrapper">
                    <div class="shap-label"><span>${feature}</span><span>${weight}%</span></div>
                    <div class="shap-track"><div class="shap-fill" style="width: ${weight}%"></div></div>
                </div>
            `;
        });

        const listContainer = document.getElementById('interventionList');
        listContainer.innerHTML = '';
        data.interventions.forEach(item => {
            const li = document.createElement('li'); li.innerText = item;
            listContainer.appendChild(li);
        });

        document.getElementById('resultsSection').style.display = 'flex';
    } catch (err) {
        alert(`Prediction pipelines crash breakdown error: ${err.message}`);
    }
});

// ==========================================
// DATASET CSV HANDLER
// ==========================================
document.getElementById('btnUpload').addEventListener('click', async () => {
    const fileInput = document.getElementById('csvFile');
    if (!fileInput.files.length) return alert("Select a valid CSV file.");

    const file = fileInput.files[0];
    const reader = new FileReader();
    reader.onload = async function(e) {
        const text = e.target.result;
        const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
        lines.shift(); 

        for (let line of lines) {
            const columns = line.split(',');
            if (columns.length < 5) continue;

            const payload = {
                name: columns[0].trim(),
                g1: parseFloat(columns[1]),
                g2: parseFloat(columns[2]),
                absences: parseInt(columns[3]),
                walc: parseInt(columns[4])
            };

            try {
                await fetch('/api/predict', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
            } catch (err) {
                console.error("Batch processing step row error:", err);
            }
        }
        updateRosterAndCharts(); 
    };
    reader.readAsText(file);
});