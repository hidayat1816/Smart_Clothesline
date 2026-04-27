const express = require("express");
const mysql = require("mysql2");

const app = express();
const PORT = 3000;

app.use(express.json());

// ===============================
// Koneksi Database
// ===============================
const db = mysql.createConnection({
    host: "localhost",
    user: "root",
    password: "",
    database: "smart_clothesline"
});

db.connect((err) => {
    if (err) {
        console.error("❌ Database gagal terhubung:", err);
    } else {
        console.log("✅ Database terhubung!");
    }
});

// ===============================
// Route Home
// ===============================
app.get("/", (req, res) => {
    res.redirect("/dashboard");
});

// ===============================
// POST: Simpan Data Sensor
// ===============================
app.post("/sensor", (req, res) => {
    const { temperature, humidity, rain, light } = req.body;

    const sql = `
        INSERT INTO sensor_logs (temperature, humidity, rain, light)
        VALUES (?, ?, ?, ?)
    `;

    db.query(sql, [temperature, humidity, rain, light], (err) => {
        if (err) {
            console.error("❌ Gagal menyimpan data:", err);
            return res.status(500).json({ message: "Gagal menyimpan data" });
        }

        res.json({
            message: "✅ Data sensor berhasil disimpan!",
            data: req.body
        });
    });
});

// ===============================
// GET: Ambil Semua Data Sensor
// ===============================
app.get("/sensor", (req, res) => {
    const sql = "SELECT * FROM sensor_logs ORDER BY created_at DESC";

    db.query(sql, (err, results) => {
        if (err) {
            console.error("❌ Gagal mengambil data:", err);
            return res.status(500).json({ message: "Gagal mengambil data" });
        }

        res.json(results);
    });
});

// ===============================
// DASHBOARD
// ===============================
app.get("/dashboard", (req, res) => {
    res.send(`
<!DOCTYPE html>
<html>
<head>
    <title>Smart Clothesline Dashboard</title>
    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
    <style>
        body { font-family: Arial; padding: 20px; }
        .card {
            padding: 15px;
            margin-bottom: 20px;
            background: #f4f4f4;
            border-radius: 8px;
        }
    </style>
</head>
<body>

<h1>📊 Smart Clothesline Monitoring</h1>

<div class="card">
    <h3>🌡 Suhu Terakhir: <span id="temp">-</span> °C</h3>
    <h3>💧 Kelembaban Terakhir: <span id="hum">-</span> %</h3>
    <h3>🌧 Status Cuaca: <span id="rainStatus">-</span></h3>
    <h3>🚪 Status Jemuran: <span id="clothesStatus">-</span></h3>

    <br>
    <button onclick="simulateRain(1)">🌧 Simulasi Hujan</button>
    <button onclick="simulateRain(0)">☀ Simulasi Tidak Hujan</button>

    <br><br>
    <h3>⚙ Mode: <span id="modeStatus">AUTO</span></h3>
    <button onclick="setMode('AUTO')">AUTO</button>
    <button onclick="setMode('MANUAL')">MANUAL</button>

    <br><br>
    <div id="manualControls" style="display:none;">
        <button onclick="setManual('MASUK')">🔴 Paksa MASUK</button>
        <button onclick="setManual('KELUAR')">🟢 Paksa KELUAR</button>
    </div>
</div>

<canvas id="chartTemp"></canvas>
<br/>
<canvas id="chartHum"></canvas>

<script>
let chartTemp;
let chartHum;

let mode = "AUTO";
let manualStatus = null;

function loadData(){
    fetch("/sensor")
        .then(res => res.json())
        .then(data => {

            if(data.length === 0) return;

            const temps = data.map(d => d.temperature).reverse();
            const hums = data.map(d => d.humidity).reverse();
            const labels = data.map(d => d.id).reverse();

            document.getElementById("temp").innerText = data[0].temperature;
            document.getElementById("hum").innerText = data[0].humidity;

            const rainValue = data[0].rain;
            const rainElement = document.getElementById("rainStatus");
            const clothesElement = document.getElementById("clothesStatus");

            // Status Cuaca
            if(rainValue == 1){
                rainElement.innerText = "🔴 HUJAN";
                rainElement.style.color = "red";
            } else {
                rainElement.innerText = "🟢 TIDAK HUJAN";
                rainElement.style.color = "green";
            }

            // Mode Logic
            if(mode === "MANUAL" && manualStatus !== null){
                clothesElement.innerText =
                    manualStatus === "MASUK"
                    ? "🔴 MASUK (MANUAL)"
                    : "🟢 KELUAR (MANUAL)";

                clothesElement.style.color =
                    manualStatus === "MASUK" ? "red" : "green";
            } else {
                if(rainValue == 1){
                    clothesElement.innerText = "🔴 MASUK (AUTO)";
                    clothesElement.style.color = "red";
                } else {
                    clothesElement.innerText = "🟢 KELUAR (AUTO)";
                    clothesElement.style.color = "green";
                }
            }

            if(chartTemp) chartTemp.destroy();
            if(chartHum) chartHum.destroy();

            chartTemp = new Chart(document.getElementById("chartTemp"), {
                type: 'line',
                data: {
                    labels: labels,
                    datasets: [{
                        label: 'Suhu (°C)',
                        data: temps,
                        borderWidth: 2
                    }]
                }
            });

            chartHum = new Chart(document.getElementById("chartHum"), {
                type: 'line',
                data: {
                    labels: labels,
                    datasets: [{
                        label: 'Kelembaban (%)',
                        data: hums,
                        borderWidth: 2
                    }]
                }
            });
        });
}

function setMode(selectedMode){
    mode = selectedMode;
    document.getElementById("modeStatus").innerText = selectedMode;

    if(mode === "MANUAL"){
        document.getElementById("manualControls").style.display = "block";
    } else {
        document.getElementById("manualControls").style.display = "none";
        manualStatus = null;
    }

    loadData();
}

function setManual(status){
    manualStatus = status;
    loadData();
}

function simulateRain(value){
    fetch("/sensor", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            temperature: Math.floor(Math.random()*5)+28,
            humidity: Math.floor(Math.random()*20)+60,
            rain: value,
            light: value == 1 ? 300 : 800
        })
    })
    .then(res => res.json())
    .then(() => loadData());
}

loadData();
setInterval(loadData, 5000);
</script>

</body>
</html>
    `);
});

app.listen(PORT, () => {
    console.log("Server berjalan di http://localhost:" + PORT);
});