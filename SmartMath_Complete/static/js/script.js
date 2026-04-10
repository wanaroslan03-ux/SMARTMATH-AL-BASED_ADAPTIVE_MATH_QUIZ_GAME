// ==================== ADAPTIVE LEARNING ENGINE ====================

class AdaptiveEngine {
    constructor(age) {
        this.age = age;
        this.difficultyLevels = {
            addition: 'easy',
            subtraction: 'easy',
            multiplication: 'easy',
            division: 'easy'
        };
        this.performanceWindow = {
            addition: [],
            subtraction: [],
            multiplication: [],
            division: []
        };
        this.windowSize = 5;
        
        // Set adaptive rules based on age
        if (age >= 5 && age <= 6) {
            this.levelUpThreshold = 3;  // 3 correct to level up
            this.levelDownThreshold = 2; // 2 wrong to level down
        } else if (age >= 7 && age <= 8) {
            this.levelUpThreshold = 2;  // 2 correct to level up
            this.levelDownThreshold = 2; // 2 wrong to level down
        } else if (age >= 9 && age <= 10) {
            this.levelUpThreshold = 2;  // 2 correct to level up
            this.levelDownThreshold = 3; // 3 wrong to level down
        }
        
        console.log(`Adaptive Engine initialized for age ${age}: Level Up=${this.levelUpThreshold}, Level Down=${this.levelDownThreshold}`);
    }
    
    recordAttempt(operation, isCorrect) {
        if (!this.performanceWindow[operation]) {
            this.performanceWindow[operation] = [];
        }
        
        this.performanceWindow[operation].push(isCorrect);
        
        if (this.performanceWindow[operation].length > this.windowSize) {
            this.performanceWindow[operation].shift();
        }
        
        this.updateDifficulty(operation);
    }
    
    updateDifficulty(operation) {
        const recent = this.performanceWindow[operation];
        if (recent.length < 2) return;
        
        const recentCorrect = recent.filter(result => result).length;
        const recentWrong = recent.length - recentCorrect;
        
        const currentDifficulty = this.difficultyLevels[operation];
        const difficultyOrder = ['easy', 'medium', 'hard'];
        
        // Check for level up
        if (recentCorrect >= this.levelUpThreshold) {
            const currentIndex = difficultyOrder.indexOf(currentDifficulty);
            if (currentIndex < difficultyOrder.length - 1) {
                this.difficultyLevels[operation] = difficultyOrder[currentIndex + 1];
                console.log(`🎉 Level up! ${operation} now at ${this.difficultyLevels[operation]}`);
                this.showLevelChangeNotification('level-up', `${operation} difficulty increased to ${this.difficultyLevels[operation]}!`);
            }
            // Reset window after level up
            this.performanceWindow[operation] = [];
        }
        
        // Check for level down
        if (recentWrong >= this.levelDownThreshold) {
            const currentIndex = difficultyOrder.indexOf(currentDifficulty);
            if (currentIndex > 0) {
                this.difficultyLevels[operation] = difficultyOrder[currentIndex - 1];
                console.log(`📉 Level down. ${operation} now at ${this.difficultyLevels[operation]}`);
                this.showLevelChangeNotification('level-down', `${operation} difficulty decreased to ${this.difficultyLevels[operation]}`);
            }
            // Reset window after level down
            this.performanceWindow[operation] = [];
        }
    }
    
    getCurrentDifficulty(operation) {
        return this.difficultyLevels[operation] || 'easy';
    }
    
    showLevelChangeNotification(type, message) {
        const notification = document.createElement('div');
        notification.className = `fixed top-4 right-4 z-50 p-4 rounded-lg shadow-lg fade-in ${type === 'level-up' ? 'bg-green-100 text-green-800 border-l-4 border-green-500' : 'bg-yellow-100 text-yellow-800 border-l-4 border-yellow-500'}`;
        notification.innerHTML = `
            <div class="flex items-center">
                <span class="text-xl mr-2">${type === 'level-up' ? '📈' : '📉'}</span>
                <span class="font-bold">${message}</span>
            </div>
        `;
        document.body.appendChild(notification);
        
        // Remove notification after 3 seconds
        setTimeout(() => {
            notification.classList.remove('fade-in');
            notification.classList.add('fade-out');
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }
}

// ==================== QUIZ TIMER ====================

class QuizTimer {
    constructor(duration, onTick, onComplete) {
        this.duration = duration;
        this.timeRemaining = duration;
        this.onTick = onTick;
        this.onComplete = onComplete;
        this.interval = null;
        this.isRunning = false;
    }
    
    start() {
        if (this.isRunning) return;
        
        this.isRunning = true;
        this.interval = setInterval(() => {
            this.timeRemaining--;
            
            if (this.onTick) {
                this.onTick(this.timeRemaining);
            }
            
            if (this.timeRemaining <= 0) {
                this.stop();
                if (this.onComplete) {
                    this.onComplete();
                }
            }
        }, 1000);
    }
    
    stop() {
        if (this.interval) {
            clearInterval(this.interval);
            this.interval = null;
            this.isRunning = false;
        }
    }
    
    pause() {
        if (this.interval) {
            clearInterval(this.interval);
            this.interval = null;
            this.isRunning = false;
        }
    }
    
    resume() {
        if (!this.isRunning && this.timeRemaining > 0) {
            this.start();
        }
    }
    
    getTimeRemaining() {
        return this.timeRemaining;
    }
    
    formatTime(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    }
}

// ==================== QUIZ MANAGER ====================

class QuizManager {
    constructor(questions, operation, age) {
        this.questions = questions;
        this.operation = operation;
        this.currentQuestionIndex = 0;
        this.score = 0;
        this.correctAnswers = 0;
        this.incorrectAnswers = 0;
        this.userAnswers = [];
        this.adaptiveEngine = new AdaptiveEngine(age);
        this.timer = new QuizTimer(
            60 , // 60 seconds
            (time) => this.updateTimerDisplay(time),
            () => this.submitQuiz()
        );
        
        console.log(`Quiz Manager initialized with ${questions.length} questions for ${operation}`);
    }
    
    start() {
        if (this.questions.length === 0) {
            console.error('No questions available');
            return;
        }
        
        this.displayCurrentQuestion();
        this.timer.start();
        this.updateProgressBar();
        this.updateScoreDisplay();
    }
    
    displayCurrentQuestion() {
        if (this.currentQuestionIndex >= this.questions.length) {
            this.submitQuiz();
            return;
        }
        
        const question = this.questions[this.currentQuestionIndex];
        const difficulty = this.adaptiveEngine.getCurrentDifficulty(this.operation);
        
        // Update UI elements
        const questionNumberEl = document.getElementById('question-number');
        const questionTextEl = document.getElementById('question-text');
        const difficultyBadgeEl = document.getElementById('difficulty-badge');
        const progressPercentageEl = document.getElementById('progress-percentage');
        
        if (questionNumberEl) {
            questionNumberEl.textContent = `Question ${this.currentQuestionIndex + 1} of ${this.questions.length}`;
        }
        
        if (questionTextEl) {
            questionTextEl.textContent = question.question_text || question.text || 'No question text available';
        }
        
        if (difficultyBadgeEl) {
            difficultyBadgeEl.textContent = difficulty.toUpperCase();
            difficultyBadgeEl.className = 'px-6 py-3 text-white rounded-full font-bold text-lg ';
            
            if (difficulty === 'easy') {
                difficultyBadgeEl.classList.add('bg-green-500');
            } else if (difficulty === 'medium') {
                difficultyBadgeEl.classList.add('bg-yellow-500');
            } else {
                difficultyBadgeEl.classList.add('bg-red-500');
            }
        }
        
        if (progressPercentageEl) {
            const percentage = ((this.currentQuestionIndex + 1) / this.questions.length) * 100;
            progressPercentageEl.textContent = `${Math.round(percentage)}%`;
        }
        
        // Clear previous answer and feedback
        const answerInput = document.getElementById('answer-input');
        if (answerInput) {
            answerInput.value = '';
            answerInput.disabled = false;
            answerInput.focus();
        }
        
        // Hide next button and feedback
        const nextBtn = document.getElementById('next-btn');
        if (nextBtn) {
            nextBtn.classList.add('hidden');
        }
        
        const feedbackEl = document.getElementById('feedback');
        if (feedbackEl) {
            feedbackEl.classList.add('hidden');
            feedbackEl.innerHTML = '';
        }
        
        // Update progress
        this.updateProgressBar();
    }
    
    submitAnswer() {
        const answerInput = document.getElementById('answer-input');
        if (!answerInput) return;
        
        const userAnswer = parseFloat(answerInput.value);
        
        if (isNaN(userAnswer)) {
            this.showFeedback('error', 'Please enter a valid number');
            return;
        }
        
        const currentQuestion = this.questions[this.currentQuestionIndex];
        const difficulty = this.adaptiveEngine.getCurrentDifficulty(this.operation);
        const isCorrect = Math.abs(userAnswer - currentQuestion.correct_answer) < 0.001; // Allow small floating point differences
        
        // Record attempt
        this.adaptiveEngine.recordAttempt(this.operation, isCorrect);
        
        // Calculate points
        const pointsMap = { 'easy': 10, 'medium': 20, 'hard': 30 };
        const points = pointsMap[difficulty] || 10;
        
        if (isCorrect) {
            this.score += points;
            this.correctAnswers++;
            this.showFeedback('correct', 
                `🎉 Correct! +${points} points`, 
                currentQuestion.explanation || `The correct answer is ${currentQuestion.correct_answer}`);
        } else {
            this.incorrectAnswers++;
            this.showFeedback('incorrect', 
                '❌ Incorrect', 
                currentQuestion.explanation || `The correct answer is ${currentQuestion.correct_answer}`);
        }
        
        // Save user answer
        this.userAnswers.push({
            question: currentQuestion.question_text || currentQuestion.text,
            userAnswer: userAnswer,
            correctAnswer: currentQuestion.correct_answer,
            isCorrect: isCorrect,
            points: isCorrect ? points : 0,
            difficulty: difficulty
        });
        
        // Send to server
        this.saveAttemptToServer(currentQuestion, userAnswer, difficulty, isCorrect, points);
        
        // Update score display
        this.updateScoreDisplay();
        
        // Disable input and show next button
        answerInput.disabled = true;
        const nextBtn = document.getElementById('next-btn');
        if (nextBtn) {
            nextBtn.classList.remove('hidden');
        }
    }
    
    nextQuestion() {
        this.currentQuestionIndex++;
        
        if (this.currentQuestionIndex < this.questions.length) {
            this.displayCurrentQuestion();
        } else {
            this.submitQuiz();
        }
    }
    
    submitQuiz() {
        this.timer.stop();
        
        // Calculate results
        const totalQuestions = this.questions.length;
        const accuracy = totalQuestions > 0 ? (this.correctAnswers / totalQuestions) * 100 : 0;
        
        // Show completion message
        this.showCompletionMessage(accuracy);
        
        // Redirect to results page after delay
        setTimeout(() => {
            window.location.href = `/results?score=${this.score}&correct=${this.correctAnswers}&total=${totalQuestions}&accuracy=${Math.round(accuracy)}&operation=${this.operation}`;
        }, 2000);
    }
    
    updateTimerDisplay(time) {
        const timerElement = document.getElementById('timer');
        if (timerElement) {
            const minutes = Math.floor(time / 60);
            const seconds = time % 60;
            timerElement.textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
            
            if (time <= 30) {
                timerElement.classList.add('text-red-500', 'timer-warning');
            } else if (time <= 60) {
                timerElement.classList.add('text-yellow-500');
            }
        }
    }
    
    updateScoreDisplay() {
        const scoreElement = document.getElementById('score-display');
        if (scoreElement) {
            scoreElement.textContent = this.score;
        }
        
        const correctElement = document.getElementById('correct-count');
        if (correctElement) {
            correctElement.textContent = this.correctAnswers;
        }
        
        const incorrectElement = document.getElementById('incorrect-count');
        if (incorrectElement) {
            incorrectElement.textContent = this.incorrectAnswers;
        }
    }
    
    updateProgressBar() {
        const progress = ((this.currentQuestionIndex + 1) / this.questions.length) * 100;
        const progressBar = document.getElementById('progress-bar');
        if (progressBar) {
            progressBar.style.width = `${progress}%`;
        }
    }
    
    showFeedback(type, title, message) {
        const feedbackElement = document.getElementById('feedback');
        if (!feedbackElement) return;
        
        const bgColor = type === 'correct' ? 'bg-green-100 border-green-500' : 
                       type === 'incorrect' ? 'bg-red-100 border-red-500' : 
                       'bg-yellow-100 border-yellow-500';
        const textColor = type === 'correct' ? 'text-green-700' : 
                         type === 'incorrect' ? 'text-red-700' : 
                         'text-yellow-700';
        const icon = type === 'correct' ? '✅' : 
                    type === 'incorrect' ? '❌' : 
                    '⚠️';
        
        feedbackElement.innerHTML = `
            <div class="p-5 rounded-xl border-l-4 ${bgColor} fade-in">
                <div class="flex items-center">
                    <div class="text-2xl mr-3">${icon}</div>
                    <div>
                        <p class="font-bold ${textColor} mb-1">${title}</p>
                        <p class="text-gray-700">${message}</p>
                    </div>
                </div>
            </div>
        `;
        feedbackElement.classList.remove('hidden');
    }
    
    showCompletionMessage(accuracy) {
        const feedbackElement = document.getElementById('feedback');
        if (!feedbackElement) return;
        
        let message, emoji;
        if (accuracy >= 90) {
            message = 'Outstanding! You are a Math Genius! 🧠';
            emoji = '🎉';
        } else if (accuracy >= 70) {
            message = 'Great job! Excellent work! 💪';
            emoji = '👍';
        } else if (accuracy >= 50) {
            message = 'Good effort! Keep practicing! 📚';
            emoji = '💪';
        } else {
            message = 'Keep practicing! You will improve! ✨';
            emoji = '📚';
        }
        
        feedbackElement.innerHTML = `
            <div class="p-6 rounded-xl bg-gradient-to-r from-green-100 to-blue-100 border-2 border-green-300 fade-in">
                <div class="text-center">
                    <div class="text-5xl mb-4">${emoji}</div>
                    <h3 class="text-2xl font-bold text-gray-800 mb-2">Quiz Complete!</h3>
                    <p class="text-lg text-gray-700 mb-4">${message}</p>
                    <p class="text-gray-600">Accuracy: <span class="font-bold">${Math.round(accuracy)}%</span></p>
                    <p class="text-gray-600">Score: <span class="font-bold">${this.score} points</span></p>
                    <p class="text-sm text-gray-500 mt-4">Redirecting to results page...</p>
                </div>
            </div>
        `;
        feedbackElement.classList.remove('hidden');
    }
    
    async saveAttemptToServer(question, userAnswer, difficulty, isCorrect, points) {
        try {
            const response = await fetch('/api/submit_answer', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    question_id: question.id,
                    answer: userAnswer,
                    operation: this.operation,
                    difficulty: difficulty,
                    correct_answer: question.correct_answer,
                    explanation: question.explanation,
                    is_correct: isCorrect,
                    points_earned: isCorrect ? points : 0
                })
            });
            
            if (!response.ok) {
                console.error('Failed to save attempt to server');
                const error = await response.text();
                console.error('Error:', error);
            } else {
                const result = await response.json();
                console.log('Attempt saved:', result);
            }
        } catch (error) {
            console.error('Error saving attempt:', error);
        }
    }
}

// ==================== EVENT HANDLERS ====================

function handleQuestionDeletion() {
    document.querySelectorAll('.delete-question-btn').forEach(button => {
        button.addEventListener('click', async function(e) {
            e.preventDefault();
            const questionId = this.dataset.questionId;
            const questionText = this.dataset.questionText;
            
            if (confirm(`Are you sure you want to delete question:\n"${questionText}"?`)) {
                try {
                    const response = await fetch(`/api/questions/${questionId}`, {
                        method: 'DELETE',
                        headers: {
                            'Content-Type': 'application/json'
                        }
                    });
                    
                    if (response.ok) {
                        // Show success message
                        showNotification('Question deleted successfully!', 'success');
                        
                        // Remove the question element from DOM
                        const questionElement = this.closest('.question-item, tr, div');
                        if (questionElement) {
                            questionElement.style.opacity = '0';
                            questionElement.style.transform = 'translateX(-20px)';
                            setTimeout(() => questionElement.remove(), 300);
                        }
                    } else {
                        const error = await response.json();
                        showNotification(error.error || 'Failed to delete question', 'error');
                    }
                } catch (error) {
                    console.error('Error:', error);
                    showNotification('Error deleting question', 'error');
                }
            }
        });
    });
}

function showNotification(message, type) {
    // Remove existing notifications
    const existingNotifications = document.querySelectorAll('.custom-notification');
    existingNotifications.forEach(n => n.remove());
    
    const notification = document.createElement('div');
    notification.className = `custom-notification fixed top-4 right-4 z-50 p-4 rounded-lg shadow-lg fade-in ${type === 'success' ? 'bg-green-100 text-green-800 border-l-4 border-green-500' : 'bg-red-100 text-red-800 border-l-4 border-red-500'}`;
    notification.innerHTML = `
        <div class="flex items-center">
            <span class="text-xl mr-2">${type === 'success' ? '✅' : '❌'}</span>
            <span>${message}</span>
        </div>
    `;
    document.body.appendChild(notification);
    
    // Remove notification after 3 seconds
    setTimeout(() => {
        notification.classList.remove('fade-in');
        notification.classList.add('fade-out');
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

function initializeStudentDashboard() {
    // Add click event to operation cards
    document.querySelectorAll('.operation-card').forEach(card => {
        card.addEventListener('click', function() {
            const operation = this.dataset.operation;
            if (operation) {
                window.location.href = `/quiz/${operation}`;
            }
        });
    });
    
    // Initialize progress bars animation
    document.querySelectorAll('.progress-bar-animated').forEach(bar => {
        const width = bar.style.width || '0%';
        bar.style.width = '0%';
        setTimeout(() => {
            bar.style.transition = 'width 1s ease-in-out';
            bar.style.width = width;
        }, 100);
    });
}

function initializeTeacherDashboard() {
    // Initialize student performance table sorting
    const table = document.querySelector('.student-performance-table');
    if (table) {
        const headers = table.querySelectorAll('th[data-sort]');
        headers.forEach(header => {
            header.addEventListener('click', function() {
                const sortBy = this.dataset.sort;
                const isAsc = this.classList.contains('sort-asc');
                
                // Remove sort classes from all headers
                headers.forEach(h => {
                    h.classList.remove('sort-asc', 'sort-desc');
                });
                
                // Add sort class to clicked header
                this.classList.add(isAsc ? 'sort-desc' : 'sort-asc');
                
                // Sort table rows
                sortTable(table, sortBy, !isAsc);
            });
        });
    }
}

function sortTable(table, column, ascending = true) {
    const tbody = table.querySelector('tbody');
    const rows = Array.from(tbody.querySelectorAll('tr'));
    
    rows.sort((a, b) => {
        const aValue = a.querySelector(`td:nth-child(${columnIndex(column)})`).textContent.trim();
        const bValue = b.querySelector(`td:nth-child(${columnIndex(column)})`).textContent.trim();
        
        // Try to convert to number for numeric columns
        const aNum = parseFloat(aValue);
        const bNum = parseFloat(bValue);
        
        if (!isNaN(aNum) && !isNaN(bNum)) {
            return ascending ? aNum - bNum : bNum - aNum;
        }
        
        // Otherwise sort as string
        return ascending ? aValue.localeCompare(bValue) : bValue.localeCompare(aValue);
    });
    
    // Reappend rows in sorted order
    rows.forEach(row => tbody.appendChild(row));
}

function columnIndex(columnName) {
    const mapping = {
        'name': 1,
        'email': 2,
        'attempts': 3,
        'correct': 4,
        'accuracy': 5,
        'status': 6
    };
    return mapping[columnName] || 1;
}

// ==================== ADMIN USER MANAGEMENT FUNCTIONS ====================

// Show/Hide age field based on role
function toggleAgeField(role, type) {
    const containerId = type === 'add' ? 'new_user_age_container' : 'edit_user_age_container';
    const container = document.getElementById(containerId);
    if (container) {
        if (role === 'student') {
            container.classList.remove('hidden');
        } else {
            container.classList.add('hidden');
        }
    }
}

// Show Add User Modal
function showAddUserModal() {
    const modal = document.getElementById('addUserModal');
    if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }
    const nameInput = document.getElementById('new_user_name');
    const emailInput = document.getElementById('new_user_email');
    const roleSelect = document.getElementById('new_user_role');
    const ageSelect = document.getElementById('new_user_age');
    
    if (nameInput) nameInput.value = '';
    if (emailInput) emailInput.value = '';
    if (roleSelect) roleSelect.value = 'student';
    if (ageSelect) ageSelect.value = '';
    toggleAgeField('student', 'add');
}

// Close Add User Modal
function closeAddUserModal() {
    const modal = document.getElementById('addUserModal');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
}

// Submit Add User
async function submitAddUser(event) {
    event.preventDefault();
    
    const full_name = document.getElementById('new_user_name')?.value.trim();
    const email = document.getElementById('new_user_email')?.value.trim();
    const role = document.getElementById('new_user_role')?.value;
    const age = document.getElementById('new_user_age')?.value;
    
    if (!full_name || !email) {
        showNotification('Please fill all required fields', 'error');
        return;
    }
    
    try {
        const response = await fetch('/api/user', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                full_name: full_name,
                email: email,
                role: role,
                age: role === 'student' ? (age ? parseInt(age) : null) : null
            })
        });
        
        const result = await response.json();
        
        if (response.ok) {
            showNotification('User added successfully!', 'success');
            closeAddUserModal();
            setTimeout(() => location.reload(), 500);
        } else {
            showNotification(result.error || 'Failed to add user', 'error');
        }
    } catch (error) {
        console.error('Error:', error);
        showNotification('Error adding user', 'error');
    }
}

// Edit User
function editUser(userId) {
    // Get current user data from table using the row
    const row = document.getElementById(`user-row-${userId}`);
    if (!row) {
        console.error('User row not found');
        return;
    }
    
    const cells = row.cells;
    const userName = cells[0]?.textContent.trim() || '';
    const userEmail = cells[1]?.textContent.trim() || '';
    const userRoleSpan = cells[2]?.querySelector('span');
    let userRole = userRoleSpan ? userRoleSpan.textContent.toLowerCase() : 'student';
    
    // Get role properly
    if (userRole.includes('teacher')) userRole = 'teacher';
    if (userRole.includes('admin')) userRole = 'admin';
    
    const userAgeEl = cells[3]?.textContent.trim() || '';
    let userAge = '';
    if (userAgeEl !== '-' && userAgeEl.includes('years')) {
        userAge = userAgeEl.split(' ')[0];
    }
    
    // Populate modal
    const editUserId = document.getElementById('edit_user_id');
    const editUserName = document.getElementById('edit_user_name');
    const editUserEmail = document.getElementById('edit_user_email');
    const editUserRole = document.getElementById('edit_user_role');
    const editUserAge = document.getElementById('edit_user_age');
    
    if (editUserId) editUserId.value = userId;
    if (editUserName) editUserName.value = userName;
    if (editUserEmail) editUserEmail.value = userEmail;
    if (editUserRole) editUserRole.value = userRole;
    if (editUserAge) editUserAge.value = userAge;
    
    toggleAgeField(userRole, 'edit');
    
    // Show modal
    const modal = document.getElementById('editUserModal');
    if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }
}

// Close Edit User Modal
function closeEditUserModal() {
    const modal = document.getElementById('editUserModal');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
}

// Submit Edit User
async function submitEditUser(event) {
    event.preventDefault();
    
    const userId = document.getElementById('edit_user_id')?.value;
    const full_name = document.getElementById('edit_user_name')?.value.trim();
    const email = document.getElementById('edit_user_email')?.value.trim();
    const role = document.getElementById('edit_user_role')?.value;
    const age = document.getElementById('edit_user_age')?.value;
    
    if (!full_name || !email) {
        showNotification('Please fill all required fields', 'error');
        return;
    }
    
    try {
        const response = await fetch(`/api/user/${userId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                full_name: full_name,
                email: email,
                role: role,
                age: role === 'student' ? (age ? parseInt(age) : null) : null
            })
        });
        
        const result = await response.json();
        
        if (response.ok) {
            showNotification('User updated successfully!', 'success');
            closeEditUserModal();
            setTimeout(() => location.reload(), 500);
        } else {
            showNotification(result.error || 'Failed to update user', 'error');
        }
    } catch (error) {
        console.error('Error:', error);
        showNotification('Error updating user: ' + error.message, 'error');
    }
}

// Delete User
async function deleteUser(userId, userName) {
    if (confirm(`Are you sure you want to delete user "${userName}"?\n\nThis will also delete all quiz attempts and questions by this user.`)) {
        try {
            const response = await fetch(`/api/user/${userId}`, {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json',
                }
            });
            
            const result = await response.json();
            
            if (response.ok) {
                showNotification(result.message || 'User deleted successfully!', 'success');
                const row = document.getElementById(`user-row-${userId}`);
                if (row) {
                    row.style.opacity = '0';
                    row.style.transition = 'opacity 0.3s ease';
                    setTimeout(() => row.remove(), 300);
                } else {
                    setTimeout(() => location.reload(), 500);
                }
            } else {
                showNotification(result.error || 'Failed to delete user', 'error');
            }
        } catch (error) {
            console.error('Error:', error);
            showNotification('Error deleting user', 'error');
        }
    }
}

// Add event listeners for role change in modals
function initUserManagementEventListeners() {
    // Add User modal role change
    const newUserRole = document.getElementById('new_user_role');
    if (newUserRole) {
        newUserRole.addEventListener('change', function() {
            toggleAgeField(this.value, 'add');
        });
    }
    
    // Edit User modal role change
    const editUserRole = document.getElementById('edit_user_role');
    if (editUserRole) {
        editUserRole.addEventListener('change', function() {
            toggleAgeField(this.value, 'edit');
        });
    }
    
    // Close modals when clicking outside
    window.addEventListener('click', function(event) {
        const addModal = document.getElementById('addUserModal');
        const editModal = document.getElementById('editUserModal');
        
        if (event.target === addModal) {
            closeAddUserModal();
        }
        if (event.target === editModal) {
            closeEditUserModal();
        }
    });
}

// ==================== INITIALIZATION ====================

document.addEventListener('DOMContentLoaded', function() {
    console.log('SmartMath application initialized');
    
    // Check current page and initialize appropriate features
    const path = window.location.pathname;
    
    if (path.includes('/quiz/')) {
        // Initialize quiz page
        initializeQuizPage();
    } else if (path.includes('/student/dashboard')) {
        // Initialize student dashboard
        initializeStudentDashboard();
    } else if (path.includes('/teacher/dashboard') || path.includes('/teacher/questions')) {
        // Initialize teacher pages
        initializeTeacherDashboard();
        handleQuestionDeletion();
    } else if (path.includes('/admin/dashboard')) {
        // Initialize admin dashboard
        handleQuestionDeletion();
        // Initialize user management event listeners
        initUserManagementEventListeners();
    }
    
    // Initialize delete buttons on any page
    handleQuestionDeletion();
    
    // Add fade-in animation to all elements with .fade-in class
    const fadeElements = document.querySelectorAll('.fade-in');
    fadeElements.forEach((el, index) => {
        el.style.animationDelay = `${index * 0.1}s`;
    });
    
    // Add hover effects to interactive elements
    document.querySelectorAll('.hover-lift').forEach(el => {
        el.addEventListener('mouseenter', function() {
            this.style.transition = 'transform 0.2s ease, box-shadow 0.2s ease';
        });
    });
});

function initializeQuizPage() {
    // Get quiz data from window object (set by Flask template)
    const questions = window.questionsData;
    const operation = window.operation;
    const userAge = window.userAge;
    
    if (!questions || !operation || !userAge) {
        console.error('Missing quiz data');
        showNotification('Error loading quiz. Please try again.', 'error');
        setTimeout(() => {
            window.location.href = '/student/dashboard';
        }, 2000);
        return;
    }
    
    if (questions.length === 0) {
        showNotification('No questions available for this topic.', 'error');
        setTimeout(() => {
            window.location.href = '/student/dashboard';
        }, 2000);
        return;
    }
    
    // Initialize quiz manager
    const quizManager = new QuizManager(questions, operation, userAge);
    window.quizManager = quizManager;
    
    // Start quiz
    quizManager.start();
    
    // Set up event listeners
    const submitBtn = document.getElementById('submit-btn');
    const nextBtn = document.getElementById('next-btn');
    const answerInput = document.getElementById('answer-input');
    
    if (submitBtn) {
        submitBtn.addEventListener('click', () => {
            quizManager.submitAnswer();
        });
    }
    
    if (nextBtn) {
        nextBtn.addEventListener('click', () => {
            quizManager.nextQuestion();
        });
    }
    
    if (answerInput) {
        answerInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                if (nextBtn && !nextBtn.classList.contains('hidden')) {
                    quizManager.nextQuestion();
                } else {
                    quizManager.submitAnswer();
                }
            }
        });
        
        // Auto-focus on input
        answerInput.focus();
    }
    
    // End quiz button
    const endQuizBtn = document.querySelector('[onclick*="endQuiz"]');
    if (endQuizBtn) {
        endQuizBtn.onclick = function() {
            if (confirm('Are you sure you want to end the quiz early? You will see results for completed questions only.')) {
                quizManager.submitQuiz();
            }
        };
    }
    
    // Handle browser back button
    window.addEventListener('beforeunload', function(e) {
        if (quizManager.currentQuestionIndex < quizManager.questions.length) {
            e.preventDefault();
            e.returnValue = 'Your quiz progress will be lost if you leave this page. Are you sure?';
        }
    });
}

// ==================== UTILITY FUNCTIONS ====================

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function calculateAccuracy(correct, total) {
    return total > 0 ? Math.round((correct / total) * 100) : 0;
}

function getDifficultyColor(difficulty) {
    switch(difficulty.toLowerCase()) {
        case 'easy': return 'text-green-600 bg-green-100';
        case 'medium': return 'text-yellow-600 bg-yellow-100';
        case 'hard': return 'text-red-600 bg-red-100';
        default: return 'text-gray-600 bg-gray-100';
    }
}

function getOperationIcon(operation) {
    switch(operation.toLowerCase()) {
        case 'addition': return '➕';
        case 'subtraction': return '➖';
        case 'multiplication': return '✖️';
        case 'division': return '➗';
        default: return '❓';
    }
}

// ==================== EXPORT FUNCTIONS FOR GLOBAL USE ====================

// Make functions available globally if needed
window.showNotification = showNotification;
window.formatDate = formatDate;
window.calculateAccuracy = calculateAccuracy;
window.getDifficultyColor = getDifficultyColor;
window.getOperationIcon = getOperationIcon;

// Quiz functions
window.startQuiz = function(operation) {
    window.location.href = `/quiz/${operation}`;
};

window.endQuiz = function() {
    if (window.quizManager) {
        window.quizManager.submitQuiz();
    }
};

window.logout = function() {
    if (confirm('Are you sure you want to logout?')) {
        window.location.href = '/logout';
    }
};

// Navigation functions
window.navigateTo = function(page) {
    switch(page) {
        case 'student-dashboard':
            window.location.href = '/student/dashboard';
            break;
        case 'teacher-dashboard':
            window.location.href = '/teacher/dashboard';
            break;
        case 'admin-dashboard':
            window.location.href = '/admin/dashboard';
            break;
        case 'teacher-questions':
            window.location.href = '/teacher/questions';
            break;
        case 'teacher-students':
            // Scroll to students section
            const studentSection = document.getElementById('student-section');
            if (studentSection) {
                studentSection.scrollIntoView({ behavior: 'smooth' });
            }
            break;
    }
};

// User Management Functions (global)
window.showAddUserModal = showAddUserModal;
window.closeAddUserModal = closeAddUserModal;
window.submitAddUser = submitAddUser;
window.editUser = editUser;
window.closeEditUserModal = closeEditUserModal;
window.submitEditUser = submitEditUser;
window.deleteUser = deleteUser;

console.log('SmartMath JavaScript loaded successfully! 🚀');