const express = require("express");
const mysql = require("mysql2");
const axios = require("axios");

const app = express();
const PORT = 3000;

app.use(express.json());


// KONEKSI DATABASE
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

// TELEGRAM BOT
const TELEGRAM_TOKEN = "8676825297:AAFkxZJa6apQ81tFyIdTHBhp-r0rhbZQmu8";
const CHAT_ID = "7320827027";

function sendTelegram(message) {

    console.log("🚀 Mengirim Telegram...");

    const url = `https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`;

    axios.post(url, {
        chat_id: CHAT_ID,
        text: message
    })
        .then((res) => {
            console.log("📩 Telegram terkirim");
            console.log(res.data);
        })
        .catch(err => {
            console.error("❌ Error Telegram:");
            console.error(err.response?.data || err.message);
        });
}

// HOME
app.get("/", (req, res) => {
    res.redirect("/dashboard");
});

// POST SENSOR
app.post("/sensor", (req, res) => {

    const { temperature, humidity, rain, light, device_name } = req.body;

    const sql = `
        INSERT INTO sensor_logs
        (temperature, humidity, rain, light, device_name)
        VALUES (?, ?, ?, ?, ?)
    `;

    // TELEGRAM
    if (rain == 1) {

        sendTelegram(`
⚠️ HUJAN TERDETEKSI!

🌡 Suhu : ${temperature}°C
💧 Humidity : ${humidity}%
🚪 Jemuran otomatis masuk
        `);

    }

    db.query(
        sql,
        [temperature, humidity, rain, light, device_name || "Jemuran Utama"],
        (err) => {

            if (err) {
                console.error("❌ Gagal simpan:", err);

                return res.status(500).json({
                    message: "Gagal simpan data"
                });
            }

            res.json({
                message: "✅ Data sensor berhasil disimpan!",
                data: req.body
            });

        }
    );

});

// GET SENSOR
app.get("/sensor", (req, res) => {

    const sql =
        "SELECT * FROM sensor_logs ORDER BY created_at DESC";

    db.query(sql, (err, results) => {

        if (err) {

            console.error("❌ Gagal ambil data:", err);

            return res.status(500).json({
                message: "Gagal ambil data"
            });

        }

        res.json(results);

    });

});

// DELETE SENSOR
app.delete("/sensor/:id", (req, res) => {

    const id = req.params.id;

    db.query(
        "DELETE FROM sensor_logs WHERE id=?",
        [id],
        (err) => {

            if (err) {
                return res.status(500).json({
                    message: "Gagal hapus"
                });
            }

            res.json({
                message: "Data berhasil dihapus"
            });

        }
    );

});

// DASHBOARD
app.get("/dashboard", (req, res) => {

    res.send(`
<!DOCTYPE html>
<html>

<head>

<title>Smart Clothesline Dashboard</title>

<script src="https://cdn.jsdelivr.net/npm/chart.js"></script>

<style>

:root{
--bg:#f3f6fb;
--card:#ffffff;
--text:#111827;
}

.dark{
--bg:#0f172a;
--card:#1e293b;
--text:#f8fafc;
}

body{
margin:0;
font-family:Segoe UI;
background:var(--bg);
color:var(--text);
transition:.3s;
}

.container{
max-width:1200px;
margin:auto;
padding:20px;
}

h1{
text-align:center;
margin-bottom:30px;
}

.grid{
display:grid;
grid-template-columns:repeat(auto-fit,minmax(240px,1fr));
gap:20px;
}

.card{
background:var(--card);
padding:20px;
border-radius:18px;
box-shadow:0 10px 25px rgba(0,0,0,.08);
transition:.3s;
}

.card:hover{
transform:translateY(-5px);
}

.big{
grid-column:span 2;
}

.value{
font-size:32px;
font-weight:bold;
margin-top:10px;
}

.status{
font-size:24px;
font-weight:bold;
margin-top:10px;
}

.green{
color:#22c55e;
}

.red{
color:#ef4444;
}

button{
padding:10px 16px;
border:none;
border-radius:10px;
cursor:pointer;
margin:5px;
font-weight:bold;
}

.toggle{
position:fixed;
right:20px;
top:20px;
}

canvas{
max-height:350px;
}

</style>

</head>

<body>

<button class="toggle" onclick="toggleDark()">
🌙
</button>

<div class="container">

<h1>
📊 Smart Clothesline Dashboard
</h1>

<select id="deviceSelect" onchange="load()">

<option value="all">
Semua Device
</option>

<option value="Jemuran Utama">
Jemuran Utama
</option>

<option value="Jemuran Belakang">
Jemuran Belakang
</option>

<option value="Jemuran Atap">
Jemuran Atap
</option>

</select>

<br><br>

<div class="grid">

<div class="card">
🌡 Suhu
<div id="temp" class="value">-</div>
</div>

<div class="card">
💧 Kelembaban
<div id="hum" class="value">-</div>
</div>

<div class="card">
🌧 Cuaca
<div id="rain" class="status">-</div>
</div>

<div class="card">
🚪 Jemuran
<div id="cloth" class="status">-</div>
</div>

<div class="card">
📡 Device
<div id="device" class="status">-</div>
</div>

<div class="card big">

⚙️ Mode :
<span id="mode">AUTO</span>

<br><br>

<button onclick="setMode('AUTO')">
AUTO
</button>

<button onclick="setMode('MANUAL')">
MANUAL
</button>

<div id="manual" style="display:none;">

<button onclick="setManual('MASUK')">
MASUK
</button>

<button onclick="setManual('KELUAR')">
KELUAR
</button>

</div>

<br><br>

<button onclick="simulateRain(1)">
🌧 Simulasi Hujan
</button>

<button onclick="simulateRain(0)">
☀️ Simulasi Cerah
</button>

</div>

<div class="card big">
<canvas id="c1"></canvas>
</div>

<div class="card big">
<canvas id="c2"></canvas>
</div>

</div>
</div>

<script>

let chart1;
let chart2;

let mode = "AUTO";
let manual = null;

function load(){
const selected =
document.getElementById("deviceSelect").value;

fetch("/sensor")

.then(r=>r.json())

.then(d=>{
    if(selected !== "all"){

d = d.filter(
x => x.device_name === selected
);

}

if(d.length===0) return;

document.getElementById("temp")
.innerText = d[0].temperature+"°C";

document.getElementById("hum")
.innerText = d[0].humidity+"%";

const rain = d[0].rain;

const rainEl = document.getElementById("rain");

const clothEl = document.getElementById("cloth");

const deviceEl = document.getElementById("device");

// CUACA
rainEl.innerText =
rain == 1 ? "HUJAN" : "CERAH";

rainEl.className =
rain == 1 ? "status red" : "status green";

// JEMURAN
if(mode==="MANUAL" && manual){

clothEl.innerText = manual;

clothEl.className =
manual==="MASUK"
? "status red"
: "status green";

}else{

clothEl.innerText =
rain == 1 ? "MASUK" : "KELUAR";

clothEl.className =
rain == 1 ? "status red" : "status green";

}

// ONLINE / OFFLINE
const lastTime =
new Date(d[0].created_at);

const now =
new Date();

const diff =
(now - lastTime) / 1000;

if(diff <= 10){

deviceEl.innerText = "🟢 ONLINE";
deviceEl.className = "status green";

}else{

deviceEl.innerText = "🔴 OFFLINE";
deviceEl.className = "status red";

}

// CHART
const labels =
d.map(x =>
new Date(x.created_at)
.toLocaleTimeString()
).reverse();

const temp =
d.map(x => x.temperature).reverse();

const hum =
d.map(x => x.humidity).reverse();

if(chart1) chart1.destroy();
if(chart2) chart2.destroy();

chart1 = new Chart(c1,{
type:'line',
data:{
labels,
datasets:[{
label:'Suhu',
data:temp,
borderWidth:3
}]
}
});

chart2 = new Chart(c2,{
type:'line',
data:{
labels,
datasets:[{
label:'Kelembaban',
data:hum,
borderWidth:3
}]
}
});

});

}

function setMode(m){

mode = m;

document.getElementById("mode")
.innerText = m;

document.getElementById("manual")
.style.display =
m==="MANUAL"
? "block"
: "none";

load();

}

function setManual(s){

manual = s;

load();

}

function simulateRain(value){

fetch("/sensor",{

method:"POST",

headers:{
"Content-Type":"application/json"
},

body:JSON.stringify({

temperature:
Math.floor(Math.random()*5)+28,

humidity:
Math.floor(Math.random()*20)+60,

rain:value,

light:value==1 ? 300 : 800,

device_name:
document.getElementById("deviceSelect").value

})

})
.then(r=>r.json())
.then(()=>load());

}

function toggleDark(){

document.body
.classList.toggle("dark");

}

load();

setInterval(load,5000);

</script>

</body>
</html>
`);

});

// ADMIN PANEL
app.get("/admin", (req, res) => {

    res.send(`
<!DOCTYPE html>
<html>

<head>

<title>Admin Panel</title>

<style>

body{
font-family:Arial;
padding:20px;
}

table{
border-collapse:collapse;
width:100%;
}

th,td{
border:1px solid #ddd;
padding:10px;
text-align:center;
}

th{
background:#111827;
color:white;
}

button{
padding:6px 10px;
cursor:pointer;
}

</style>

</head>

<body>

<h1>
⚙️ Admin Panel Smart Clothesline
</h1>

<table>

<thead>

<tr>
<th>ID</th>
<th>Suhu</th>
<th>Kelembaban</th>
<th>Rain</th>
<th>Light</th>
<th>Waktu</th>
<th>Aksi</th>
</tr>

</thead>

<tbody id="tableData"></tbody>

</table>

<script>

function loadTable(){

fetch("/sensor")

.then(r=>r.json())

.then(data=>{

let html = "";

data.forEach(d=>{

html += \`

<tr>

<td>\${d.id}</td>

<td>\${d.temperature}°C</td>

<td>\${d.humidity}%</td>

<td>\${d.rain}</td>

<td>\${d.light}</td>

<td>
\${new Date(d.created_at)
.toLocaleString()}
</td>

<td>

<button onclick="deleteData(\${d.id})">
🗑 Hapus
</button>

</td>

</tr>

\`;

});

document.getElementById("tableData")
.innerHTML = html;

});

}

function deleteData(id){

fetch("/sensor/"+id,{
method:"DELETE"
})
.then(()=>loadTable());

}

loadTable();

setInterval(loadTable,5000);

</script>

</body>
</html>
`);

});

// SERVER
app.listen(PORT, () => {

    console.log(
        "🚀 Server berjalan di http://localhost:" + PORT
    );

});