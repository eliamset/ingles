const dom = {
    playerContainer: document.getElementById('player-container'),
    startContainer: document.getElementById('start-container'),
    gameContainer: document.getElementById('game-container'),
    highScoresContainer: document.getElementById('high-scores-container'),
    questionElement: document.getElementById('question'),
    answerButtonsElement: document.getElementById('answer-buttons'),
    mainTitle: document.getElementById('main-title'),
    scoreDisplay: document.getElementById('score-display'),
    categorySelectionContainer: document.getElementById('category-selection'),
    timerBar: document.getElementById('timer-bar'),
    loader: document.getElementById('loader'),
    highScoresList: document.getElementById('high-scores-list'),
    backToMenuBtn: document.getElementById('back-to-menu-btn'),
    playerNameInput: document.getElementById('player-name-input'),
    playerLoginBtn: document.getElementById('player-login-btn'),
    mainMenuContainer: document.getElementById('main-menu'),
    classicModeBtn: document.getElementById('classic-mode-btn'),
    timeAttackModeBtn: document.getElementById('time-attack-mode-btn'),
    marathonModeBtn: document.getElementById('marathon-mode-btn'),
    highScoresBtn: document.getElementById('high-scores-btn'),
    difficultySelectionContainer: document.getElementById('difficulty-selection'),
    modeFilter: document.getElementById('mode-filter'),
    difficultyFilter: document.getElementById('difficulty-filter'),
    categoryFilter: document.getElementById('category-filter'),
    resetFiltersBtn: document.getElementById('reset-filters-btn'),
    mainTimerDisplay: document.getElementById('main-timer-display'),
    scoreCounter: document.getElementById('score-counter'),
    micBtn: document.getElementById('mic-btn'),
    gameOverSound: document.getElementById('game-over-sound'),
    lifeline5050Btn: document.getElementById('lifeline-5050'),
    lifelinePistaBtn: document.getElementById('lifeline-pista'),
    lifelineEspejoBtn: document.getElementById('lifeline-espejo'),
    lifelineRayosXBtn: document.getElementById('lifeline-rayos-x'),
    lifelineDetectorBtn: document.getElementById('lifeline-detector'),
    lifelineRuletaBtn: document.getElementById('lifeline-ruleta'),
    lifelineAcumulativoBtn: document.getElementById('lifeline-acumulativo'),
};

const screens = {
    player: dom.playerContainer,
    start: dom.startContainer,
    game: dom.gameContainer,
    highScores: dom.highScoresContainer,
};

let gameState = {};
let recognition;

// --- SONIDOS ---
const correctSound = new Audio('correct.mp3');
const incorrectSound = new Audio('incorrect.mp3');

// --- CONSTANTES DE JUEGO ---
const TIME_LIMIT_PER_QUESTION = 15;
const TIME_ATTACK_DURATION = 120;

// --- CATEGORÍAS DE LA API (Open Trivia DB) ---
const CATEGORIES = {
    'Geography': 22,
    'Science & Nature': 17,
    'History': 23,
    'Sports': 21,
    'Film': 11
};

const DIFFICULTIES = {
    'Easy': 'easy',
    'Medium': 'medium',
    'Hard': 'hard'
};

const GAME_MODES = {
    CLASSIC: 'classic',
    TIME_ATTACK: 'time_attack',
    MARATHON: 'marathon'
};

const modeDisplayNames = {
    [GAME_MODES.CLASSIC]: 'Classic',
    [GAME_MODES.TIME_ATTACK]: 'Time Attack',
    [GAME_MODES.MARATHON]: 'Marathon',
};

function resetGameState(playerName) {
    gameState = {
        shuffledQuestions: [],
        currentQuestionIndex: 0,
        score: 0,
        questionTimer: null,
        mainGameTimer: null,
        timeLeft: 0,
        currentPlayer: playerName,
        currentCategory: { id: null, name: null },
        currentDifficulty: null,
        currentMode: null,
        lifelines: {
            used5050: false,
            pistaCooldown: 0,
            usedEspejo: false,
            usedRayosX: 0,
            usedDetector: 0,
            usedRuleta: false,
            acumulativoLevel: 1,
            acumulativoUsedThisTurn: false,
            detectorUsedThisTurn: false,
            fiftyFiftyUsedThisTurn: false
        },
        amount: 0,
    };
}

function showScreen(screenName) {
    Object.values(screens).forEach(container => container.classList.add('hidden'));
    if (screens[screenName]) {
        screens[screenName].classList.remove('hidden');
    }
}

function showMainMenu() {
    showScreen('start');
    dom.mainMenuContainer.classList.remove('hidden');
    dom.categorySelectionContainer.classList.add('hidden');
    dom.difficultySelectionContainer.classList.add('hidden');
    dom.scoreDisplay.classList.add('hidden');
    dom.loader.classList.add('hidden');
    dom.mainTitle.innerText = `Hello, ${gameState.currentPlayer}!`;
}

function showCategorySelection() {
    dom.mainMenuContainer.classList.add('hidden');
    dom.categorySelectionContainer.classList.remove('hidden');
    dom.mainTitle.innerText = 'Classic Mode: Choose Category';
    dom.categorySelectionContainer.innerHTML = '';

    for (const categoryName in CATEGORIES) {
        const categoryId = CATEGORIES[categoryName];
        const button = document.createElement('button');
        button.innerText = categoryName;
        button.classList.add('btn');
        button.addEventListener('click', () => showDifficultySelection(GAME_MODES.CLASSIC, categoryId, categoryName));
        dom.categorySelectionContainer.appendChild(button);
    }
}

function showDifficultySelection(mode, categoryId = null, categoryName = null) {
    gameState.currentMode = mode;
    gameState.currentCategory = { id: categoryId, name: categoryName };
    dom.categorySelectionContainer.classList.add('hidden');
    dom.difficultySelectionContainer.classList.remove('hidden');
    dom.mainTitle.innerText = 'Choose a Difficulty';
    dom.difficultySelectionContainer.innerHTML = '';

    for (const difficultyName in DIFFICULTIES) {
        const difficultyId = DIFFICULTIES[difficultyName];
        const button = document.createElement('button');
        button.innerText = difficultyName;
        button.classList.add('btn');
        button.addEventListener('click', () => startGame(difficultyId));
        dom.difficultySelectionContainer.appendChild(button);
    }
}

function showHighScores() {
    showScreen('highScores');
    populateFilters();
    filterAndRenderScores();
}

function populateFilters() {
    dom.modeFilter.innerHTML = '<option value="all">All Modes</option>';
    dom.difficultyFilter.innerHTML = '<option value="all">All Difficulties</option>';
    dom.categoryFilter.innerHTML = '<option value="all">All Categories</option>';

    Object.keys(GAME_MODES).forEach(modeKey => {
        dom.modeFilter.innerHTML += `<option value="${GAME_MODES[modeKey]}">${modeDisplayNames[GAME_MODES[modeKey]]}</option>`;
    });
    Object.keys(DIFFICULTIES).forEach(diffName => {
        dom.difficultyFilter.innerHTML += `<option value="${DIFFICULTIES[diffName]}">${diffName}</option>`;
    });
    Object.keys(CATEGORIES).forEach(catName => {
        dom.categoryFilter.innerHTML += `<option value="${CATEGORIES[catName]}">${catName}</option>`;
    });
}

function filterAndRenderScores() {
    const allScores = Object.keys(localStorage).filter(key => key.startsWith('highScore_')).map(key => {
        const parts = key.split('_');
        return {
            player: parts[1],
            mode: parts[2],
            difficulty: parts[3],
            category: parts[4],
            score: parseInt(localStorage.getItem(key), 10)
        };
    });

    const selectedMode = dom.modeFilter.value;
    const selectedDifficulty = dom.difficultyFilter.value;
    const selectedCategory = dom.categoryFilter.value;

    const filteredScores = allScores.filter(score => {
        const modeMatch = selectedMode === 'all' || score.mode === selectedMode;
        const difficultyMatch = selectedDifficulty === 'all' || score.difficulty === selectedDifficulty;
        const categoryMatch = selectedCategory === 'all' || score.category === selectedCategory;
        return modeMatch && difficultyMatch && categoryMatch;
    }).sort((a, b) => b.score - a.score);

    dom.highScoresList.innerHTML = '';
    filteredScores.forEach(score => {
        const categoryName = Object.keys(CATEGORIES).find(name => CATEGORIES[name] == score.category) || 'Any';
        const difficultyName = Object.keys(DIFFICULTIES).find(name => DIFFICULTIES[name] === score.difficulty) || 'N/A';
        const modeName = modeDisplayNames[score.mode] || 'Unknown';

        const li = document.createElement('li');
        li.innerHTML = `<strong>${score.player}</strong> - ${score.score} points <br><small>${modeName} | ${difficultyName} | ${categoryName}</small>`;
        dom.highScoresList.appendChild(li);
    });
}

async function startGame(difficultyId) {
    gameState.currentDifficulty = difficultyId;
    dom.difficultySelectionContainer.classList.add('hidden');
    dom.loader.classList.remove('hidden');

    gameState.amount = gameState.currentMode === GAME_MODES.TIME_ATTACK ? 50 : 20;
    const questions = await fetchQuestions(gameState.currentDifficulty, gameState.currentCategory.id, gameState.amount);

    dom.loader.classList.add('hidden');

    if (questions && questions.length > 0) {
        showScreen('game');
        gameState.shuffledQuestions = questions;
        gameState.currentQuestionIndex = 0;
        gameState.score = 0;
        dom.scoreCounter.innerText = `Score: 0`;
        gameState.lifelines = {
            used5050: false,
            pistaCooldown: 0,
            usedEspejo: false,
            usedRayosX: 0,
            usedDetector: 0,
            usedRuleta: false,
            acumulativoLevel: 1,
            acumulativoUsedThisTurn: false,
            detectorUsedThisTurn: false,
            fiftyFiftyUsedThisTurn: false
        };

        if (gameState.currentMode === GAME_MODES.TIME_ATTACK) {
            startTimeAttackTimer();
        } else {
            dom.mainTimerDisplay.classList.add('hidden');
        }
        if (recognition) {
            dom.micBtn.classList.remove('hidden');
        }
        setNextQuestion();
    } else {
        alert('No questions found for this combination. Please try another.');
        showMainMenu();
    }
}

async function fetchQuestions(difficulty, categoryId, amount) {
    let API_URL = `https://opentdb.com/api.php?amount=${amount}&type=multiple&encode=url3986`;
    if (categoryId) {
        API_URL += `&category=${categoryId}`;
    }
    if (difficulty) {
        API_URL += `&difficulty=${difficulty}`;
    }
    try {
        const response = await fetch(API_URL);
        if (!response.ok) throw new Error('Network response was not ok.');
        const data = await response.json();
        if (data.response_code !== 0) {
            // Si no hay preguntas para esa combo, vuelve al menú
            console.error('API could not return questions for the selection.');
            return null;
        }

        // Transformar los datos de la API a nuestro formato
        return data.results.map(apiQuestion => {
            const incorrectAnswers = apiQuestion.incorrect_answers.map(text => ({ text: decodeURIComponent(text), correct: false }));
            const correctAnswer = { text: decodeURIComponent(apiQuestion.correct_answer), correct: true };
            const allAnswers = [...incorrectAnswers, correctAnswer];
            return {
                question: decodeURIComponent(apiQuestion.question),
                answers: allAnswers.sort(() => Math.random() - 0.5) // Barajar respuestas
            };
        });
    } catch (error) {
        console.error('Error fetching questions:', error);
        return null;
    }
}

function setNextQuestion() {
    resetState();

    if (!gameState.lifelines.acumulativoUsedThisTurn) {
        gameState.lifelines.acumulativoLevel = Math.min(3, gameState.lifelines.acumulativoLevel + 1);
    }
    gameState.lifelines.pistaCooldown++;
    gameState.lifelines.acumulativoUsedThisTurn = false;
    gameState.lifelines.detectorUsedThisTurn = false;
    gameState.lifelines.fiftyFiftyUsedThisTurn = false;


    if (gameState.currentQuestionIndex < gameState.shuffledQuestions.length) {
        showQuestion(gameState.shuffledQuestions[gameState.currentQuestionIndex]);
        startTimer();
    } else {
        endGame();
    }
}

function startTimer() {
    gameState.timeLeft = TIME_LIMIT_PER_QUESTION * 1000; // en milisegundos
    dom.timerBar.style.width = '100%';
    
    gameState.questionTimer = setInterval(() => {
        gameState.timeLeft -= 100;
        dom.timerBar.style.width = `${(gameState.timeLeft / (TIME_LIMIT_PER_QUESTION * 1000)) * 100}%`;
        if (gameState.timeLeft <= 0) {
            clearInterval(gameState.questionTimer);
            handleTimeUp();
        }
    }, 100);
}

function startTimeAttackTimer() {
    let timeLeftInSeconds = TIME_ATTACK_DURATION;
    dom.mainTimerDisplay.classList.remove('hidden');

    gameState.mainGameTimer = setInterval(() => {
        timeLeftInSeconds--;
        const minutes = Math.floor(timeLeftInSeconds / 60);
        const seconds = timeLeftInSeconds % 60;
        dom.mainTimerDisplay.innerText = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

        if (timeLeftInSeconds <= 0) {
            endGame();
        }
    }, 1000);
}

function handleTimeUp() {
    incorrectSound.play();
    showCorrectAnswer();
    prepareNextQuestion();
}

function showQuestion(question) {
    dom.questionElement.innerText = question.question;
    question.answers.forEach(answer => {
        const button = document.createElement('button');
        button.innerText = answer.text;
        button.classList.add('btn');
        if (answer.correct) {
            button.dataset.correct = answer.correct;
        }
        button.addEventListener('click', selectAnswer);
        dom.answerButtonsElement.appendChild(button);
    });
}

function resetState() {
    clearInterval(gameState.questionTimer);
    dom.answerButtonsElement.innerHTML = '';
    updateLifelineButtons();
}

function selectAnswer(e) {
    clearInterval(gameState.questionTimer); // Pausa el temporizador por pregunta
    const selectedButton = e.target;
    const correct = selectedButton.dataset.correct === "true";

    if (correct) {
        gameState.score++;
        dom.scoreCounter.innerText = `Score: ${gameState.score}`;
        correctSound.play();
        selectedButton.classList.remove('incorrect'); // Ensure no conflicting classes
        selectedButton.classList.add('correct');
        showCorrectAnswer();
        prepareNextQuestion();
    } else {
        incorrectSound.play();
        selectedButton.classList.remove('correct');
        selectedButton.classList.add('incorrect');
        showCorrectAnswer();
        prepareNextQuestion();
    }
}

function showCorrectAnswer() {
    Array.from(dom.answerButtonsElement.children).forEach(button => {
        button.disabled = true; // Deshabilita todos los botones
        if (button.dataset.correct === "true") {
            button.classList.add('correct'); // Muestra la respuesta correcta
        } else {
            button.classList.add('incorrect'); // Marca las incorrectas
        }
    });
}

function triggerAnimation(element, animationClass, duration = 400) {
    if (!element) return;
    element.classList.add(animationClass);
    setTimeout(() => {
        element.classList.remove(animationClass);
    }, duration);
}

function updateLifelineButtons() {
    dom.lifeline5050Btn.disabled = gameState.lifelines.used5050 || gameState.lifelines.detectorUsedThisTurn;
    dom.lifelinePistaBtn.disabled = gameState.lifelines.pistaCooldown < 3;
    dom.lifelineEspejoBtn.disabled = gameState.lifelines.usedEspejo || gameState.currentQuestionIndex >= gameState.shuffledQuestions.length - 1;
    dom.lifelineRayosXBtn.disabled = gameState.lifelines.usedRayosX >= 2;
    dom.lifelineDetectorBtn.disabled = gameState.lifelines.usedDetector >= 3 || gameState.lifelines.detectorUsedThisTurn || gameState.lifelines.fiftyFiftyUsedThisTurn;
    dom.lifelineRuletaBtn.disabled = gameState.lifelines.usedRuleta;
    dom.lifelineAcumulativoBtn.disabled = gameState.lifelines.acumulativoUsedThisTurn;
    dom.lifelineAcumulativoBtn.dataset.level = gameState.lifelines.acumulativoLevel;
}

function use5050() {
    if (dom.lifeline5050Btn.disabled) return;
    triggerAnimation(dom.lifeline5050Btn, 'activated');
    gameState.lifelines.used5050 = true;
    gameState.lifelines.fiftyFiftyUsedThisTurn = true;
    const incorrectButtons = Array.from(dom.answerButtonsElement.children).filter(button => !button.dataset.correct);
    incorrectButtons.sort(() => Math.random() - 0.5).slice(0, 2).forEach(button => {
        button.classList.add('answer-btn-hide');
        button.disabled = true;
    });
    updateLifelineButtons();
}

function usePista() {
    if (dom.lifelinePistaBtn.disabled) return;
    triggerAnimation(dom.lifelinePistaBtn, 'activated');
    gameState.lifelines.pistaCooldown = 0;
    const incorrectButtons = Array.from(dom.answerButtonsElement.children).filter(button => !button.dataset.correct && !button.disabled);
    if (incorrectButtons.length > 0) {
        const buttonToHide = incorrectButtons[0];
        buttonToHide.classList.add('answer-btn-hide');
        buttonToHide.disabled = true;
        alert('Hint: One of the incorrect answers has been removed.');
    }
    updateLifelineButtons();
}

function useEspejo() {
    if (dom.lifelineEspejoBtn.disabled) return;
    triggerAnimation(dom.lifelineEspejoBtn, 'activated');
    gameState.lifelines.usedEspejo = true;
    updateLifelineButtons(); // Disable button immediately
    const correctButton = Array.from(dom.answerButtonsElement.children).find(button => button.dataset.correct);
    if (correctButton) {
        correctButton.classList.add('answer-btn-highlight');
        setTimeout(() => {
            selectAnswer({ target: correctButton });
        }, 1200); // Give animation time to play
    }
}

function useRayosX() {
    if (dom.lifelineRayosXBtn.disabled) return;
    triggerAnimation(dom.lifelineRayosXBtn, 'activated');
    gameState.lifelines.usedRayosX++;
    const correctButton = Array.from(dom.answerButtonsElement.children).find(button => button.dataset.correct);
    if (correctButton) {
        const text = correctButton.innerText.replace(/\s/g, '');
        if (text.length > 0) {
            const randomIndex = Math.floor(Math.random() * text.length);
            alert(`X-Ray: A letter in the correct answer is "${text[randomIndex]}"`);
        }
    }
    updateLifelineButtons();
}

function useDetector() {
    if (dom.lifelineDetectorBtn.disabled) return;
    triggerAnimation(dom.lifelineDetectorBtn, 'activated');
    gameState.lifelines.usedDetector++;
    gameState.lifelines.detectorUsedThisTurn = true;
    const incorrectButtons = Array.from(dom.answerButtonsElement.children).filter(button => !button.dataset.correct && !button.disabled);
    if (incorrectButtons.length > 0) {
        const buttonToHide = incorrectButtons[0];
        buttonToHide.classList.add('answer-btn-hide');
        buttonToHide.disabled = true;
    }
    updateLifelineButtons();
}

function useRuleta() {
    if (dom.lifelineRuletaBtn.disabled) return;
    triggerAnimation(dom.lifelineRuletaBtn, 'activated');
    gameState.lifelines.usedRuleta = true;
    const roll = Math.random();
    if (roll < 0.3) {
        alert('Crazy Roulette: Bad luck! Nothing happened.');
    } else if (roll < 0.6) {
        alert('Crazy Roulette: You won a 50/50!');
        const incorrectButtons = Array.from(dom.answerButtonsElement.children).filter(button => !button.dataset.correct && !button.disabled);
        incorrectButtons.sort(() => Math.random() - 0.5).slice(0, 2).forEach(button => {
            button.classList.add('answer-btn-hide');
            button.disabled = true;
        });
    } else if (roll < 0.9) {
        alert('Crazy Roulette: You won a Hint!');
        const incorrectButtons = Array.from(dom.answerButtonsElement.children).filter(button => !button.dataset.correct && !button.disabled);
        if (incorrectButtons.length > 0) {
            const btn = incorrectButtons[0];
            btn.classList.add('answer-btn-hide');
            btn.disabled = true;
        }
    } else {
        alert('Crazy Roulette: Jackpot! Automatic correct answer!');
        const correctButton = Array.from(dom.answerButtonsElement.children).find(button => button.dataset.correct);
        if (correctButton) {
            correctButton.classList.add('answer-btn-highlight');
            setTimeout(() => {
                selectAnswer({ target: correctButton });
            }, 1200);
        }
    }
    updateLifelineButtons();
}

function useAcumulativo() {
    if (dom.lifelineAcumulativoBtn.disabled) return;
    triggerAnimation(dom.lifelineAcumulativoBtn, 'activated');
    gameState.lifelines.acumulativoUsedThisTurn = true;
    const incorrectButtons = Array.from(dom.answerButtonsElement.children).filter(button => !button.dataset.correct && !button.disabled);
    const correctButton = Array.from(dom.answerButtonsElement.children).find(button => button.dataset.correct);

    if (gameState.lifelines.acumulativoLevel === 1 && incorrectButtons.length > 0) {
        const btn = incorrectButtons[0];
        btn.classList.add('answer-btn-hide');
        btn.disabled = true;
    }
    if (gameState.lifelines.acumulativoLevel === 2 && incorrectButtons.length > 1) {
        incorrectButtons.slice(0, 2).forEach(b => {
            b.classList.add('answer-btn-hide');
            b.disabled = true;
        });
    }
    if (gameState.lifelines.acumulativoLevel === 3 && correctButton) {
        correctButton.classList.add('answer-btn-highlight');
        setTimeout(() => selectAnswer({ target: correctButton }), 1200);
    }

    gameState.lifelines.acumulativoLevel = 1;
    updateLifelineButtons();
}

function prepareNextQuestion() {
    setTimeout(() => {
        gameState.currentQuestionIndex++;
        setNextQuestion();
    }, 2000);
}

function endGame() {
    clearInterval(gameState.questionTimer);
    clearInterval(gameState.mainGameTimer);
    
    const difficultyIdForRecord = gameState.currentDifficulty || 'any';
    const categoryIdForRecord = gameState.currentCategory && gameState.currentCategory.id ? gameState.currentCategory.id : 'any';
    const highScoreKey = `highScore_${gameState.currentPlayer}_${gameState.currentMode}_${difficultyIdForRecord}_${categoryIdForRecord}`;
    const highScore = localStorage.getItem(highScoreKey) || 0;
    let scoreMessage;

    if (gameState.currentMode === GAME_MODES.TIME_ATTACK) {
        scoreMessage = `Time's up! You answered ${gameState.score} questions.`;
    } else {
        scoreMessage = `Your final score: ${gameState.score} out of ${gameState.amount}`;
    }
    if (gameState.score > highScore) {
        localStorage.setItem(highScoreKey, gameState.score);
        scoreMessage += `\nNew personal record!`;
    } else {
        if (highScore > 0) {
            scoreMessage += `\n(Your record: ${highScore} points)`;
        }
    }
    dom.mainTitle.innerText = 'Game Over!';
    dom.scoreDisplay.innerText = scoreMessage;
    dom.gameOverSound.play();
    dom.micBtn.classList.add('hidden');
    showMainMenu();
}

init();
function init() {
    dom.playerLoginBtn.addEventListener('click', () => {
        const playerName = dom.playerNameInput.value.trim();
        if (playerName) {
            resetGameState(playerName);
            showMainMenu();
        } else {
            alert('Please enter a name.');
        }
    });

    // Web Speech API Setup
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
        recognition = new SpeechRecognition();
        recognition.lang = 'en-US';
        recognition.continuous = false;
        recognition.interimResults = false;

        dom.micBtn.addEventListener('click', () => {
            recognition.start();
        });

        recognition.onstart = () => {
            dom.micBtn.classList.add('mic-listening');
            dom.micBtn.disabled = true;
        };

        recognition.onend = () => {
            dom.micBtn.classList.remove('mic-listening');
            dom.micBtn.disabled = false;
        };

        recognition.onerror = (event) => {
            console.error('Speech recognition error:', event.error);
            alert(`Recognition error: ${event.error}. Please ensure microphone access is allowed.`);
        };

        recognition.onresult = (event) => {
            const transcript = event.results[0][0].transcript.toLowerCase().trim();
            const matchedButton = Array.from(dom.answerButtonsElement.children).find(button => transcript.includes(button.innerText.toLowerCase().trim()));
            if (matchedButton && !matchedButton.disabled) {
                matchedButton.click();
            } else {
                alert(`No answer matching "${transcript}" was found. Please try again.`);
            }
        };
    } else {
        console.log("Web Speech API is not supported by this browser.");
    }

    dom.classicModeBtn.addEventListener('click', showCategorySelection);
    dom.timeAttackModeBtn.addEventListener('click', () => showDifficultySelection(GAME_MODES.TIME_ATTACK));
    dom.marathonModeBtn.addEventListener('click', () => {
        gameState.currentMode = GAME_MODES.MARATHON;
        gameState.currentCategory = { id: null, name: null };
        startGame(null); // null for any difficulty
    });
    dom.highScoresBtn.addEventListener('click', showHighScores);
    dom.backToMenuBtn.addEventListener('click', showMainMenu);
    dom.lifeline5050Btn.addEventListener('click', use5050);
    dom.lifelinePistaBtn.addEventListener('click', usePista);
    dom.lifelineEspejoBtn.addEventListener('click', useEspejo);
    dom.lifelineRayosXBtn.addEventListener('click', useRayosX);
    dom.lifelineDetectorBtn.addEventListener('click', useDetector);
    dom.lifelineRuletaBtn.addEventListener('click', useRuleta);
    dom.lifelineAcumulativoBtn.addEventListener('click', useAcumulativo);
    [dom.modeFilter, dom.difficultyFilter, dom.categoryFilter].forEach(filter => filter.addEventListener('change', filterAndRenderScores));
    dom.resetFiltersBtn.addEventListener('click', () => {
        populateFilters();
        filterAndRenderScores();
    });
    showScreen('player');
}