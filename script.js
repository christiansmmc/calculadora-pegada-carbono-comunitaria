"use strict";
const emissionFactors = {
    transport: {
        car_km: 0.192,
        bus_km: 0.089,
        plane_km: 0.255
    },
    energy: {
        kwh: 0.084
    },
    gas: {
        glp_kg: 2.98
    },
    food: {
        beef_kg: 27.0,
        chicken_kg: 6.9,
        dairy_liter: 1.3
    }
};

const DEFAULT_SERVING_KG = 0.15;

function select(id) {
    return document.getElementById(id);
}

function numberFromInput(inputId) {
    const raw = select(inputId).value.trim();
    const num = Number(raw);
    return Number.isFinite(num) && num > 0 ? num : 0;
}

function formatKg(kg) {
    return `${kg.toFixed(1)} kg CO2e/mês`;
}

function formatPercent(p) {
    return `${p.toFixed(0)}%`;
}

function calculateFootprint() {
    const carroKm = numberFromInput("carro_km_mes");
    const onibusKm = numberFromInput("onibus_km_mes");
    const aviaoKm = numberFromInput("aviao_km_mes");

    const transportKg =
        carroKm * emissionFactors.transport.car_km +
        onibusKm * emissionFactors.transport.bus_km +
        aviaoKm * emissionFactors.transport.plane_km;

    const kwhMes = numberFromInput("kwh_mes");
    const glpBotijoesMes = numberFromInput("glp_botijoes_mes");
    const glpKgMes = glpBotijoesMes * 13;
    const energyKg = kwhMes * emissionFactors.energy.kwh;
    const gasKg = glpKgMes * emissionFactors.gas.glp_kg;
    const householdKg = energyKg + gasKg;

    const bovinaKgMes = numberFromInput("kg_bovina_mes");
    const frangoKgMes = numberFromInput("kg_frango_mes");
    const laticiniosKgMes = numberFromInput("kg_laticinios_mes");

    const foodKg =
        bovinaKgMes * emissionFactors.food.beef_kg +
        frangoKgMes * emissionFactors.food.chicken_kg +
        laticiniosKgMes * emissionFactors.food.dairy_liter;

    const totalKg = transportKg + householdKg + foodKg;

    return {
        totalKg,
        categories: {
            transportKg,
            householdKg,
            foodKg
        },
        inputs: {
            carroKm, onibusKm, aviaoKm, kwhMes, glpBotijoesMes,
            bovinaKgMes, frangoKgMes, laticiniosKgMes
        }
    };
}

function renderBars(container, categories, totalKg) {
    container.innerHTML = "";
    const entries = [
        { key: "transportKg", label: "Transporte", className: "transport" },
        { key: "householdKg", label: "Energia + Gás", className: "energy" },
        { key: "foodKg", label: "Alimentação", className: "food" }
    ];
    entries.forEach(({ key, label, className }) => {
        const value = categories[key];
        const pct = totalKg > 0 ? (value / totalKg) * 100 : 0;
        const wrapper = document.createElement("div");
        wrapper.className = `bar ${className}`;

        const labelEl = document.createElement("div");
        labelEl.className = "label";
        labelEl.innerHTML = `<span>${label}</span><span>${formatKg(value)} • ${formatPercent(pct)}</span>`;

        const span = document.createElement("span");
        span.style.width = `${Math.max(2, Math.min(100, pct))}%`;

        wrapper.appendChild(labelEl);
        wrapper.appendChild(span);
        container.appendChild(wrapper);
    });
}

function saveCurrent(result) {
    const payload = {
        timestamp: new Date().toISOString(),
        result
    };
    try {
        localStorage.setItem("pegadaUltima", JSON.stringify(payload));
        const hist = JSON.parse(localStorage.getItem("pegadaHistorico") || "[]");
        hist.unshift(payload);
        localStorage.setItem("pegadaHistorico", JSON.stringify(hist.slice(0, 10)));
        alert("Resultado salvo no dispositivo (localStorage).");
    } catch (e) {
        console.error(e);
    }
}

function loadLast() {
    try {
        const raw = localStorage.getItem("pegadaUltima");
        return raw ? JSON.parse(raw) : null;
    } catch (e) {
        return null;
    }
}

function compareWithLast(currentTotal) {
    const last = loadLast();
    if (!last) return { hasData: false };
    const lastTotal = last.result.totalKg;
    const diff = currentTotal - lastTotal;
    const pct = lastTotal > 0 ? (diff / lastTotal) * 100 : 0;
    return { hasData: true, lastTotal, diff, pct };
}

function handleSubmit(e) {
    e.preventDefault();
    const r = calculateFootprint();
    const resultado = select("resultado");
    const resumo = select("resumo");
    const distribuicao = select("distribuicao");

    resumo.textContent = `Estimativa total: ${formatKg(r.totalKg)}.`;
    renderBars(distribuicao, r.categories, r.totalKg);

    resultado.hidden = false;
    window.scrollTo({ top: resultado.offsetTop - 12, behavior: "smooth" });

    resultado.dataset.current = JSON.stringify(r);
}

function handleClear() {
    const ids = [
        "carro_km_mes", "onibus_km_mes", "aviao_km_mes",
        "kwh_mes", "glp_botijoes_mes",
        "kg_bovina_mes", "kg_frango_mes", "kg_laticinios_mes"
    ];
    ids.forEach(id => select(id).value = "");
    select("resultado").hidden = true;
    select("comparacao").hidden = true;
}

function handleSave() {
    const resultado = select("resultado");
    const current = resultado.dataset.current ? JSON.parse(resultado.dataset.current) : null;
    if (!current) return;
    saveCurrent(current);
}

function handleCompare() {
    const resultado = select("resultado");
    const current = resultado.dataset.current ? JSON.parse(resultado.dataset.current) : null;
    if (!current) return;
    const cmp = compareWithLast(current.totalKg);
    const el = select("comparacao");
    if (!cmp.hasData) {
        el.textContent = "Sem resultado salvo para comparação.";
        el.hidden = false;
        return;
    }
    const tendencia = cmp.diff === 0 ? "sem variação" : (cmp.diff < 0 ? "redução" : "aumento");
    el.textContent = `Último: ${formatKg(cmp.lastTotal)} • Diferença: ${formatKg(Math.abs(cmp.diff))} (${formatPercent(Math.abs(cmp.pct))}, ${tendencia}).`;
    el.hidden = false;
}

function main() {
    select("form-pegada").addEventListener("submit", handleSubmit);
    select("btn-limpar").addEventListener("click", handleClear);
    select("btn-salvar").addEventListener("click", handleSave);
    select("btn-comparar").addEventListener("click", handleCompare);
}

document.addEventListener("DOMContentLoaded", main);


