const inputField = document.getElementById('queryInput');
const runBtn = document.getElementById('runBtn');
const resultsArea = document.getElementById('results');
const variationContainer = document.getElementById('variations');
const nodeContainer = document.getElementById('nodes');
const latencyLabel = document.getElementById('latency');

async function runExpansion() {
    const query = inputField.value.trim();
    if (!query) return;

    if (CONFIG.API_KEY === "YOUR_API_KEY_HERE" || !CONFIG.API_KEY) {
        alert("Please set your API Key in config.js");
        return;
    }

    const startTime = performance.now();
    toggleLoading(true);

    try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${CONFIG.MODEL}:generateContent?key=${CONFIG.API_KEY}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: `Act as a search engineer. Rewrite the following query into 3 distinct search variations to maximize retrieval recall and the query you're returning should be detailed: "${query}". Format the output as a simple JSON array of strings: ["var1", "var2", "var3"]` }] }],
                generationConfig: { responseMimeType: "application/json" }
            })
        });

        const data = await response.json();
        const expansions = JSON.parse(data.candidates[0].content.parts[0].text);
        
        const fullSearch = (query + " " + expansions.join(" ")).toLowerCase();

const stopWords = ["what","is","the","a","an","of","in","to","how","and","for","on"];

const keywords = fullSearch
.split(" ")
.filter(word => !stopWords.includes(word) && word.length > 3);

const originalMatches = DATABASE.filter(item =>
    item.title.toLowerCase().includes(query.toLowerCase())
);

const scoredNodes = DATABASE.map(item => {

    const text = (item.title + " " + item.content).toLowerCase();

    let score = 0;

    keywords.forEach(word => {
        if (text.includes(word)) {
            score++;
        }
    });

    return { ...item, score };

});

const noiseNodes = scoredNodes.filter(item => item.score < 3);

const matches = scoredNodes
    .filter(item => item.score >= 3)
    .sort((a,b) => b.score - a.score)
    .slice(0,5);             // retrieve top 5 nodes

        renderUI(expansions, matches, performance.now() - startTime,originalMatches.length,noiseNodes.length);
    } catch (error) {
        console.error(error);
        alert("API Error. Check your key and internet connection.");
    } finally {
        toggleLoading(false);
    }
}

function toggleLoading(isLoading) {
    runBtn.disabled = isLoading;
    document.getElementById('loader').classList.toggle('hidden', !isLoading);
    document.getElementById('btnText').innerText = isLoading ? "PROCESSING..." : "OPTIMIZE & EXPAND";
}

function renderUI(vars, hits, time, originalCount,noiseCount) {
    resultsArea.classList.remove('hidden');
    latencyLabel.innerText = `${Math.round(time)}ms`;
    variationContainer.innerHTML = vars.map(v => `<div>"${v}"</div>`).join('');
    nodeContainer.innerHTML = hits.length ? hits.map(h => `
        <div class="node-item">
            <h4 class="text-blue-400 font-bold text-sm mb-1">${h.title}</h4>
            <p class="text-slate-400 text-sm">${h.content}</p>
        </div>
    `).join('') : '<p class="p-6 text-slate-600 italic">No nodes matched.</p>';
    const improvement = Math.max(0, hits.length - originalCount);

document.getElementById("r3Metric").innerText =
`R3 Retrieval Improvement: +${improvement} additional nodes retrieved`;

document.getElementById("r4Metric").innerText =
`R4 Noise Filtered: ${noiseCount} irrelevant nodes removed`;
    }

runBtn.addEventListener('click', runExpansion);