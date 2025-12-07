// Game state
let gameState = {
    userRole: '', // 'groom' or 'bride'
    userName: '',
    userAddress: '',
    partnerName: '',
    userCode: '',
    partnerCode: '',
    currentQuestion: 0,
    answers: [],
    ceremonyId: ''
};

// Questions for the ceremony
const questions = [
    "How much do you love your partner? Describe your feelings.",
    "Do you care deeply for your partner? Tell us why.",
    "What things do you like the most about your partner?",
    "Will you keep your partner happy? How will you do this?",
    "Do you promise that you will take care of your partner in all circumstances?",
    "Do you consider your partner as your husband/wife for life?"
];

// Generate unique code
function generateCode() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
}

// Show specific screen
function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(screen => {
        screen.classList.remove('active');
    });
    document.getElementById(screenId).classList.add('active');
}

// Select role (Groom or Bride)
function selectRole(role) {
    gameState.userRole = role;
    const title = role === 'groom' ? 'Groom Registration' : 'Bride Registration';
    const partnerLabel = role === 'groom' ? "Bride's Name *" : "Groom's Name *";
    
    document.getElementById('registrationTitle').textContent = title;
    document.getElementById('partnerLabel').textContent = partnerLabel;
    
    showScreen('registrationScreen');
}

// Handle registration form submission
async function handleRegistration(event) {
    event.preventDefault();
    
    gameState.userName = document.getElementById('userName').value;
    gameState.userAddress = document.getElementById('userAddress').value;
    gameState.partnerName = document.getElementById('partnerName').value;
    gameState.userCode = generateCode();
    gameState.ceremonyId = generateCode() + '-' + Date.now();
    
    // Save to server
    await saveUserData();
    
    document.getElementById('displayCode').textContent = gameState.userCode;
    showScreen('codeScreen');
}

// Save user data to server
async function saveUserData() {
    const data = {
        code: gameState.userCode,
        role: gameState.userRole,
        name: gameState.userName,
        address: gameState.userAddress,
        partnerName: gameState.partnerName,
        ceremonyId: gameState.ceremonyId,
        answers: [],
        completed: false
    };
    
    try {
        const response = await fetch('http://localhost:3000/api/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        const result = await response.json();
        console.log('User registered:', result);
    } catch (error) {
        console.error('Error saving user data:', error);
        alert('Unable to connect to server. Please make sure the server is running on http://localhost:3000');
    }
}

// Enter partner's code and start immediately
async function enterPartnerCode() {
    const partnerCode = document.getElementById('partnerCodeInput').value.trim().toUpperCase();
    
    if (!partnerCode) {
        alert('Please enter a valid code');
        return;
    }
    
    try {
        const response = await fetch(`http://localhost:3000/api/user/${partnerCode}`);
        const partnerData = await response.json();
        
        if (partnerData.success) {
            gameState.partnerCode = partnerCode;
            
            // Link the partners
            await fetch('http://localhost:3000/api/link', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    code1: gameState.userCode,
                    code2: partnerCode
                })
            });
            
            // Start questions immediately - no waiting
            startQuestions();
        } else {
            alert('Invalid code or partner not found. Please check the code and try again.');
        }
    } catch (error) {
        console.error('Error finding partner:', error);
        alert('Unable to connect to server. Make sure server is running.');
    }
}

// Start questions immediately without waiting
function waitForPartner() {
    // Just start the questions - no need to wait
    startQuestions();
}

// Start the question ceremony
function startQuestions() {
    gameState.currentQuestion = 0;
    gameState.answers = [];
    showScreen('questionsScreen');
    
    // Display the code at the top
    document.getElementById('codeAtTop').textContent = gameState.userCode;
    
    displayQuestion();
}

// Display current question
function displayQuestion() {
    const progress = ((gameState.currentQuestion) / questions.length) * 100;
    document.getElementById('progressBar').style.width = progress + '%';
    document.getElementById('questionText').textContent = questions[gameState.currentQuestion];
    document.getElementById('answerInput').value = '';
}

// Submit answer to current question
function submitAnswer() {
    const answer = document.getElementById('answerInput').value.trim();
    
    if (!answer) {
        alert('Please provide an answer');
        return;
    }
    
    // Check for negative responses
    const isLastQuestion = gameState.currentQuestion === questions.length - 1;
    const isNegative = checkNegativeAnswer(answer, isLastQuestion);
    
    if (isNegative) {
        failCeremony('You did not agree to the marriage commitment. The ceremony cannot continue.');
        return;
    }
    
    gameState.answers.push(answer);
    gameState.currentQuestion++;
    
    // Check if all questions are completed
    if (gameState.currentQuestion >= questions.length) {
        submitAllAnswers();
    } else {
        displayQuestion();
    }
}

// Check if answer is negative
function checkNegativeAnswer(answer, isLastQuestion) {
    const lowerAnswer = answer.toLowerCase();
    const negativeWords = ['no', "don't", "won't", "cannot", "can't", "never", "refuse", "disagree"];
    
    // For the last question (marriage commitment), be more strict
    if (isLastQuestion) {
        const positiveWords = ['yes', 'i do', 'of course', 'definitely', 'absolutely', 'agree', 'accept'];
        const hasPositive = positiveWords.some(word => lowerAnswer.includes(word));
        const hasNegative = negativeWords.some(word => lowerAnswer.includes(word));
        
        if (hasNegative || (!hasPositive && lowerAnswer.length < 10)) {
            return true;
        }
    } else {
        // For other questions, check for strong negative indicators
        if (negativeWords.some(word => lowerAnswer.startsWith(word))) {
            return true;
        }
    }
    
    return false;
}

// Submit all answers to server
async function submitAllAnswers() {
    try {
        await fetch('http://localhost:3000/api/submit-answers', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                code: gameState.userCode,
                answers: gameState.answers
            })
        });
        
        // Show waiting screen and display code
        showScreen('waitingScreen');
        
        // Make sure element exists before setting text
        const codeElement = document.getElementById('codeAtWaiting');
        if (codeElement) {
            codeElement.textContent = gameState.userCode;
        }
        
        checkForCertificate();
    } catch (error) {
        console.error('Error submitting answers:', error);
        alert('Unable to submit answers. Please check your connection.');
    }
}

// Check if partner has completed to show certificate
async function checkForCertificate() {
    const interval = setInterval(async () => {
        try {
            const response = await fetch(`http://localhost:3000/api/user/${gameState.userCode}`);
            const data = await response.json();
            
            if (data.success && data.user.partnerCode) {
                // Check if partner exists and completed
                const partnerResponse = await fetch(`http://localhost:3000/api/user/${data.user.partnerCode}`);
                const partnerData = await partnerResponse.json();
                
                if (partnerData.success && partnerData.user.completed) {
                    clearInterval(interval);
                    
                    // Check if either partner failed
                    if (data.user.failed || partnerData.user.failed) {
                        failCeremony('One of the partners did not agree to all commitments.');
                    } else {
                        generateCertificate(data.user, partnerData.user);
                    }
                }
            }
        } catch (error) {
            console.error('Error checking for certificate:', error);
        }
    }, 2000);
}

// Generate marriage certificate
function generateCertificate(user1, user2) {
    // Determine groom and bride
    const groom = user1.role === 'groom' ? user1 : user2;
    const bride = user1.role === 'bride' ? user1 : user2;
    
    const today = new Date();
    const dateStr = today.toLocaleDateString('en-US', { 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
    });
    
    document.getElementById('groomNameCert').textContent = groom.name;
    document.getElementById('brideNameCert').textContent = bride.name;
    document.getElementById('marriageDate').textContent = dateStr;
    document.getElementById('groomAddressCert').textContent = groom.address;
    document.getElementById('brideAddressCert').textContent = bride.address;
    document.getElementById('groomSigName').textContent = groom.name;
    document.getElementById('brideSigName').textContent = bride.name;
    document.getElementById('certificateId').textContent = gameState.ceremonyId;
    
    showScreen('certificateScreen');
}

// Fail the ceremony
async function failCeremony(reason) {
    document.getElementById('failureReason').textContent = reason;
    
    // Mark as failed on server
    try {
        await fetch('http://localhost:3000/api/fail-ceremony', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code: gameState.userCode })
        });
    } catch (error) {
        console.error('Error marking ceremony as failed:', error);
    }
    
    showScreen('failedScreen');
}

// Download certificate as image
async function downloadCertificate() {
    try {
        // Use html2canvas library from CDN
        const script = document.createElement('script');
        script.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
        document.head.appendChild(script);
        
        script.onload = async () => {
            const certificate = document.getElementById('certificate');
            const canvas = await html2canvas(certificate, {
                scale: 2,
                backgroundColor: '#ffffff',
                logging: false
            });
            
            // Convert to image and download
            const link = document.createElement('a');
            link.download = `Marriage_Certificate_${gameState.ceremonyId}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
        };
    } catch (error) {
        console.error('Error downloading certificate:', error);
        alert('Unable to download certificate. Please try the PDF option or use browser print.');
    }
}

// Download certificate as PDF
async function downloadCertificatePDF() {
    try {
        // Load required libraries
        const html2canvasScript = document.createElement('script');
        html2canvasScript.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
        document.head.appendChild(html2canvasScript);
        
        html2canvasScript.onload = () => {
            const jsPDFScript = document.createElement('script');
            jsPDFScript.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
            document.head.appendChild(jsPDFScript);
            
            jsPDFScript.onload = async () => {
                const certificate = document.getElementById('certificate');
                const canvas = await html2canvas(certificate, {
                    scale: 2,
                    backgroundColor: '#ffffff',
                    logging: false
                });
                
                const imgData = canvas.toDataURL('image/png');
                const { jsPDF } = window.jspdf;
                const pdf = new jsPDF({
                    orientation: 'portrait',
                    unit: 'mm',
                    format: 'a4'
                });
                
                const imgWidth = 210; // A4 width in mm
                const imgHeight = (canvas.height * imgWidth) / canvas.width;
                
                pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight);
                pdf.save(`Marriage_Certificate_${gameState.ceremonyId}.pdf`);
            };
        };
    } catch (error) {
        console.error('Error downloading PDF:', error);
        alert('Unable to download PDF. Please try the image option or use browser print.');
    }
}