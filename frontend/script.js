
// ==========================================
// QR SHIELD - FRONTEND JAVASCRIPT
// ==========================================

// Get HTML elements
const urlTab = document.getElementById("urlTab");
const qrTab = document.getElementById("qrTab");

const urlSection = document.getElementById("urlSection");
const qrSection = document.getElementById("qrSection");

const urlInput = document.getElementById("urlInput");
const analyzeBtn = document.getElementById("analyzeBtn");

const qrInput = document.getElementById("qrInput");
const scanBtn = document.getElementById("scanBtn");

const loading = document.getElementById("loading");
const resultSection = document.getElementById("resultSection");

const verdict = document.getElementById("verdict");
const riskScore = document.getElementById("riskScore");
const riskLevel = document.getElementById("riskLevel");
const riskProgress = document.getElementById("riskProgress");

const indicators = document.getElementById("indicators");
const recommendation = document.getElementById("recommendation");
const errorMessage = document.getElementById("errorMessage");

const decodedUrl = document.getElementById("decodedUrl");
const clearBtn = document.getElementById("clearBtn");

const previewContainer = document.getElementById("previewContainer");
const qrPreview = document.getElementById("qrPreview");


// ==========================================
// SWITCH TO URL TAB
// ==========================================

urlTab.addEventListener("click", () => {

    urlTab.classList.add("active");
    qrTab.classList.remove("active");

    urlSection.classList.remove("hidden");
    qrSection.classList.add("hidden");

    resultSection.classList.add("hidden");
    errorMessage.textContent = "";

});


// ==========================================
// SWITCH TO QR TAB
// ==========================================

qrTab.addEventListener("click", () => {

    qrTab.classList.add("active");
    urlTab.classList.remove("active");

    qrSection.classList.remove("hidden");
    urlSection.classList.add("hidden");

    resultSection.classList.add("hidden");
    errorMessage.textContent = "";

});


// ==========================================
// QR IMAGE PREVIEW
// ==========================================

qrInput.addEventListener("change", () => {

    const file = qrInput.files[0];

    previewContainer.classList.add("hidden");
    errorMessage.textContent = "";

    if (!file) {
        return;
    }

    // Validate image type
    if (!["image/png", "image/jpeg"].includes(file.type)) {

        errorMessage.textContent =
            "Please select a PNG or JPEG image.";

        qrInput.value = "";
        return;
    }

    // Validate image size (5 MB)
    if (file.size > 5 * 1024 * 1024) {

        errorMessage.textContent =
            "Image size must be less than 5 MB.";

        qrInput.value = "";
        return;
    }

    // Preview selected image
    const imageURL = URL.createObjectURL(file);

    qrPreview.onload = () => {

        previewContainer.classList.remove("hidden");

        URL.revokeObjectURL(imageURL);

    };

    qrPreview.onerror = () => {

        errorMessage.textContent = "Unable to preview this image.";

        URL.revokeObjectURL(imageURL);

    };

    qrPreview.src = imageURL;

});


// ==========================================
// URL ANALYSIS BUTTON
// ==========================================

analyzeBtn.addEventListener("click", analyzeURL);


// Press Enter to analyze URL
urlInput.addEventListener("keypress", (event) => {

    if (event.key === "Enter") {
        analyzeURL();
    }

});


// ==========================================
// ANALYZE URL FUNCTION
// ==========================================

async function analyzeURL() {

    const url = urlInput.value.trim();

    if (!url) {

        errorMessage.textContent =
            "Please enter a URL to analyze.";

        resultSection.classList.add("hidden");
        return;
    }

    errorMessage.textContent = "";
    resultSection.classList.add("hidden");

    loading.classList.remove("hidden");

    analyzeBtn.disabled = true;
    analyzeBtn.textContent = "Analyzing...";

    try {

        const response = await fetch(
            "http://127.0.0.1:8000/api/analyze",
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    url: url
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {

            throw new Error(
                data.detail || "URL analysis failed."
            );

        }

        displayResults(data);

    } catch (error) {

        errorMessage.textContent = error.message;

        console.error(error);

    } finally {

        loading.classList.add("hidden");

        analyzeBtn.disabled = false;
        analyzeBtn.textContent = "Analyze URL";

    }

}


// ==========================================
// QR CODE SCANNING BUTTON
// ==========================================

scanBtn.addEventListener("click", scanQRCode);


// ==========================================
// SCAN QR CODE FUNCTION
// ==========================================

async function scanQRCode() {

    const file = qrInput.files[0];

    if (!file) {

        errorMessage.textContent =
            "Please upload a QR code image.";

        resultSection.classList.add("hidden");
        return;
    }

    errorMessage.textContent = "";
    resultSection.classList.add("hidden");

    loading.classList.remove("hidden");

    scanBtn.disabled = true;
    scanBtn.textContent = "Scanning QR Code...";

    try {

        const formData = new FormData();

        formData.append("file", file);

        const response = await fetch(
            "http://127.0.0.1:8000/api/scan-qr",
            {
                method: "POST",
                body: formData
            }
        );

        const data = await response.json();

        if (!response.ok) {

            throw new Error(
                data.detail || "QR scanning failed."
            );

        }

        displayResults(data);

    } catch (error) {

        errorMessage.textContent = error.message;

        console.error(error);

    } finally {

        loading.classList.add("hidden");

        scanBtn.disabled = false;
        scanBtn.textContent = "Scan QR Code";

    }

}


// ==========================================
// DISPLAY ANALYSIS RESULTS
// ==========================================

function displayResults(data) {

    resultSection.classList.remove("hidden");

    // Display decoded URL
    if (data.decoded_url) {

        decodedUrl.textContent =
            "Decoded QR URL: " + data.decoded_url;

    } else {

        decodedUrl.textContent = "";

    }

    // Display verdict
    verdict.textContent = data.verdict;

    // Display risk score
    const score = Math.max(
        0,
        Math.min(100, Number(data.risk_score) || 0)
    );

    riskScore.textContent = score + "%";

    riskProgress.style.width = score + "%";

    // Risk level styling
    const level = String(data.risk_level || "").toLowerCase();

    riskProgress.className = "risk-progress";
    riskLevel.className = "risk-level";

    if (level === "high") {

        riskProgress.style.background = "#f87171";

        riskLevel.classList.add("risk-high");

        verdict.style.color = "#f87171";

    } else if (level === "medium") {

        riskProgress.style.background = "#facc15";

        riskLevel.classList.add("risk-medium");

        verdict.style.color = "#facc15";

    } else {

        riskProgress.style.background = "#a3e635";

        riskLevel.classList.add("risk-low");

        verdict.style.color = "#a3e635";

    }

    riskLevel.textContent =
        "Risk Level: " + data.risk_level;

    // Display security indicators
    indicators.innerHTML = "";

    (data.indicators || []).forEach((indicator) => {

        const li = document.createElement("li");

        li.textContent = indicator;

        indicators.appendChild(li);

    });

    // Display recommendation
    recommendation.textContent =
        data.recommendation || "No recommendation available.";

}


// ==========================================
// CLEAR RESULTS BUTTON
// ==========================================

clearBtn.addEventListener("click", () => {

    // Clear inputs
    urlInput.value = "";
    qrInput.value = "";

    // Hide results and errors
    resultSection.classList.add("hidden");
    errorMessage.textContent = "";

    // Reset result text
    decodedUrl.textContent = "";
    verdict.textContent = "";

    riskScore.textContent = "0%";
    riskLevel.textContent = "";

    // Reset risk bar
    riskProgress.style.width = "0%";
    riskProgress.style.background = "#a3e635";

    // Clear indicators and recommendation
    indicators.innerHTML = "";
    recommendation.textContent = "";

    // Clear QR preview
    previewContainer.classList.add("hidden");
    qrPreview.removeAttribute("src");

});
