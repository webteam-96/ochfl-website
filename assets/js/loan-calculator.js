// Utility: Format numbers with Indian commas
function formatINR(num) {
    return num.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

// Sliders
var amountSlider = document.getElementById('loan-amount-slider');
var tenureSlider = document.getElementById('loan-tenure-slider');
var interestSlider = document.getElementById('loan-interest-slider');

// Create Loan Amount Slider
noUiSlider.create(amountSlider, {
    start: 100000,
    connect: [true, false],
    range: {
        'min': 10000,
        'max': 5000000
    },
    step: 1000
});

// Create Tenure Slider
noUiSlider.create(tenureSlider, {
    start: 120,
    connect: [true, false],
    range: {
        'min': 12,
        'max': 360
    },
    step: 6
});

// Create Interest Rate Slider
noUiSlider.create(interestSlider, {
    start: 10,
    connect: [true, false],
    range: {
        'min': 4.10,
        'max': 16.20
    },
    step: 0.01
});

// Elements to display values
var amountVal = document.getElementById('loan-amount-val');
var tenureVal = document.getElementById('loan-tenure-val');
var interestVal = document.getElementById('loan-interest-val');

// Elements for results
var emiEl = document.getElementById('emi');
var totalInterestEl = document.getElementById('total-interest');
var totalPaymentEl = document.getElementById('total-payment');

// Update function
function updateEMI() {
    var loanAmount = parseFloat(amountSlider.noUiSlider.get());
    var months = parseInt(tenureSlider.noUiSlider.get());
    var interestRate = parseFloat(interestSlider.noUiSlider.get());

    amountVal.innerText = formatINR(Math.round(loanAmount));
    tenureVal.innerText = months;
    interestVal.innerText = interestRate.toFixed(2);

    // EMI Calculation
    var monthlyRate = (interestRate / 100) / 12;
    var top = Math.pow((1 + monthlyRate), months);
    var emi = (loanAmount * monthlyRate * top) / (top - 1);
    var totalPayment = emi * months;
    var totalInterest = totalPayment - loanAmount;

    // Display results
    emiEl.innerText = formatINR(emi);
    totalInterestEl.innerText = formatINR(totalInterest);
    totalPaymentEl.innerText = formatINR(totalPayment);
}

// Attach listeners
amountSlider.noUiSlider.on('update', updateEMI);
tenureSlider.noUiSlider.on('update', updateEMI);
interestSlider.noUiSlider.on('update', updateEMI);

// Initial calculation
updateEMI();
