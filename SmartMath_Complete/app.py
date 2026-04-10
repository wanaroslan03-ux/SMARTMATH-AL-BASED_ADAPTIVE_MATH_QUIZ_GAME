from flask import Flask, render_template, request, jsonify, redirect, url_for, session, flash
from flask_sqlalchemy import SQLAlchemy
from datetime import datetime
import os
import json

app = Flask(__name__)
app.config['SECRET_KEY'] = 'smartmath_secret_key_123'
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///SmartMath.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

db = SQLAlchemy(app)

# ==================== DATABASE MODELS ====================

class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    full_name = db.Column(db.String(100), nullable=False, unique=True)
    email = db.Column(db.String(100))
    password = db.Column(db.String(100))
    role = db.Column(db.String(20), nullable=False)  # 'student', 'teacher', 'admin'
    age = db.Column(db.Integer)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Relationships
    attempts = db.relationship('QuizAttempt', backref='user', lazy=True)
    questions = db.relationship('Question', backref='creator', lazy=True)

class Question(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    question_text = db.Column(db.String(500), nullable=False)
    operation = db.Column(db.String(50), nullable=False)  # 'addition', 'subtraction', 'multiplication', 'division'
    difficulty = db.Column(db.String(20), nullable=False)  # 'easy', 'medium', 'hard'
    correct_answer = db.Column(db.Float, nullable=False)
    explanation = db.Column(db.String(500))
    created_by = db.Column(db.Integer, db.ForeignKey('user.id'))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class QuizAttempt(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    operation = db.Column(db.String(50), nullable=False)
    question_id = db.Column(db.Integer, db.ForeignKey('question.id'))
    user_answer = db.Column(db.Float, nullable=False)
    is_correct = db.Column(db.Boolean, nullable=False)
    difficulty = db.Column(db.String(20))
    points_earned = db.Column(db.Integer, default=0)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Relationship
    question = db.relationship('Question', backref='attempts', lazy=True)

# ==================== HELPER FUNCTIONS ====================

def generate_sample_questions(operation, count=10):
    """Generate sample questions if database is empty"""
    questions = []
    
    for i in range(count):
        if operation == 'addition':
            if i < 4:  # Easy
                num1 = i + 2
                num2 = i + 3
                difficulty = 'easy'
            elif i < 7:  # Medium
                num1 = i * 5 + 10
                num2 = i * 3 + 5
                difficulty = 'medium'
            else:  # Hard
                num1 = i * 10 + 25
                num2 = i * 7 + 18
                difficulty = 'hard'
            
            answer = num1 + num2
            question_text = f"{num1} + {num2} = ?"
            explanation = f"Add {num1} and {num2} to get {answer}"
            
        elif operation == 'subtraction':
            if i < 4:  # Easy
                answer = i + 3
                num2 = i + 1
                num1 = answer + num2
                difficulty = 'easy'
            elif i < 7:  # Medium
                answer = i * 3 + 5
                num2 = i * 2 + 3
                num1 = answer + num2
                difficulty = 'medium'
            else:  # Hard
                answer = i * 7 + 12
                num2 = i * 4 + 8
                num1 = answer + num2
                difficulty = 'hard'
            
            question_text = f"{num1} - {num2} = ?"
            explanation = f"Subtract {num2} from {num1} to get {answer}"
            
        elif operation == 'multiplication':
            if i < 4:  # Easy
                num1 = i + 2
                num2 = i + 3
                difficulty = 'easy'
            elif i < 7:  # Medium
                num1 = i + 5
                num2 = i + 4
                difficulty = 'medium'
            else:  # Hard
                num1 = i * 2 + 8
                num2 = i + 6
                difficulty = 'hard'
            
            answer = num1 * num2
            question_text = f"{num1} × {num2} = ?"
            explanation = f"Multiply {num1} by {num2} to get {answer}"
            
        elif operation == 'division':
            if i < 4:  # Easy
                num2 = i + 2
                answer = i + 3
                num1 = num2 * answer
                difficulty = 'easy'
            elif i < 7:  # Medium
                num2 = i + 3
                answer = i * 2 + 4
                num1 = num2 * answer
                difficulty = 'medium'
            else:  # Hard
                num2 = i * 2 + 5
                answer = i * 3 + 7
                num1 = num2 * answer
                difficulty = 'hard'
            
            question_text = f"{num1} ÷ {num2} = ?"
            explanation = f"Divide {num1} by {num2} to get {answer}"
        
        question = {
            'id': i + 1,
            'question_text': question_text,
            'operation': operation,
            'difficulty': difficulty,
            'correct_answer': answer,
            'explanation': explanation
        }
        questions.append(question)
    
    return questions

def calculate_question_stats():
    """Calculate statistics for admin dashboard"""
    questions = Question.query.all()
    question_stats = {}
    operations = ['addition', 'subtraction', 'multiplication', 'division']
    
    for op in operations:
        question_stats[op] = Question.query.filter_by(operation=op).count()
        
        # Count by difficulty
        for diff in ['easy', 'medium', 'hard']:
            question_stats[f'{op}_{diff}'] = Question.query.filter_by(
                operation=op, 
                difficulty=diff
            ).count()
    
    # Total counts by difficulty
    question_stats['easy_count'] = Question.query.filter_by(difficulty='easy').count()
    question_stats['medium_count'] = Question.query.filter_by(difficulty='medium').count()
    question_stats['hard_count'] = Question.query.filter_by(difficulty='hard').count()
    
    return question_stats

# ==================== ROUTES ====================

@app.route('/')
def home():
    return render_template('index.html')

@app.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        full_name = request.form.get('full_name', '').strip()
        
        # Case-insensitive search
        user = User.query.filter(User.full_name.ilike(full_name)).first()
        
        if user:
            session['user_id'] = user.id
            session['full_name'] = user.full_name
            session['role'] = user.role
            session['email'] = user.email
            
            # Redirect based on role
            if user.role == 'student':
                return redirect(url_for('student_dashboard'))
            elif user.role == 'teacher':
                return redirect(url_for('teacher_dashboard'))
            elif user.role == 'admin':
                return redirect(url_for('admin_dashboard'))
        else:
            flash('Name not found. Please check spelling.', 'error')
    
    return render_template('login.html')

@app.route('/register', methods=['GET', 'POST'])
def register():
    if request.method == 'POST':
        full_name = request.form.get('full_name', '').strip()
        role = request.form.get('role', 'student')
        
        # Support both 'email' and 'teacher_email' field names (for compatibility)
        email = request.form.get('email', '').strip()
        if not email:
            email = request.form.get('teacher_email', '').strip()
        
        age = request.form.get('age', type=int)
        secret_key = request.form.get('secret_key', '')
        
        # Check if name already exists
        existing_user = User.query.filter(User.full_name.ilike(full_name)).first()
        if existing_user:
            flash('This name is already registered.', 'error')
            return render_template('register.html')
        
        # Validate based on role
        if role == 'student':
            # Student validation
            if not full_name or not age:
                flash('Please fill all required fields for student.', 'error')
                return render_template('register.html')
            
            if age < 5 or age > 10:
                flash('Age must be between 5 and 10 years.', 'error')
                return render_template('register.html')
            
            # Create email for student if not provided
            if not email:
                email = f"{full_name.replace(' ', '.').lower()}@student.smartmath.com"
            
            # Create new student
            new_user = User(
                full_name=full_name,
                email=email,
                role='student',
                age=age
            )
            
        elif role == 'teacher':
            # Teacher validation
            if not full_name or not email:
                flash('Please fill all required fields for teacher. Email is required.', 'error')
                return render_template('register.html')
            
            # Check if email already exists
            existing_email = User.query.filter_by(email=email).first()
            if existing_email:
                flash('Email already registered.', 'error')
                return render_template('register.html')
            
            # Verify teacher secret key (optional)
            if secret_key and secret_key != 'SMARTMATH2024':
                flash('Invalid teacher secret key.', 'error')
                return render_template('register.html')
            
            # Create new teacher
            new_user = User(
                full_name=full_name,
                email=email,
                role='teacher',
                age=None  # Teachers don't have age
            )
            
        else:
            flash('Invalid role selected.', 'error')
            return render_template('register.html')
        
        # Save to database
        try:
            db.session.add(new_user)
            db.session.commit()
            
            flash(f'Registration successful! You can now login as {role}.', 'success')
            return redirect(url_for('login'))
            
        except Exception as e:
            db.session.rollback()
            flash(f'Error during registration: {str(e)}', 'error')
            return render_template('register.html')
    
    return render_template('register.html')

@app.route('/student/dashboard')
def student_dashboard():
    if 'user_id' not in session or session['role'] != 'student':
        return redirect(url_for('login'))
    
    user_id = session['user_id']
    user = User.query.get(user_id)
    
    # Get user's attempts
    attempts = QuizAttempt.query.filter_by(user_id=user_id).all()
    
    # Calculate statistics
    total_attempts = len(attempts)
    correct_attempts = sum(1 for a in attempts if a.is_correct)
    accuracy = (correct_attempts / total_attempts * 100) if total_attempts > 0 else 0
    total_points = sum(a.points_earned for a in attempts)
    
    # Calculate performance by operation
    operations = ['addition', 'subtraction', 'multiplication', 'division']
    operation_stats = {}
    
    for op in operations:
        op_attempts = [a for a in attempts if a.operation == op]
        op_total = len(op_attempts)
        op_correct = sum(1 for a in op_attempts if a.is_correct)
        op_accuracy = (op_correct / op_total * 100) if op_total > 0 else 0
        
        operation_stats[op] = {
            'total': op_total,
            'correct': op_correct,
            'accuracy': op_accuracy,
            'icon': {
                'addition': '➕',
                'subtraction': '➖',
                'multiplication': '✖️',
                'division': '➗'
            }[op]
        }
    
    return render_template('student_dashboard.html', 
                         user=user,
                         total_attempts=total_attempts,
                         correct_attempts=correct_attempts,
                         accuracy=round(accuracy, 1),
                         total_points=total_points,
                         operation_stats=operation_stats)

@app.route('/teacher/dashboard')
def teacher_dashboard():
    if 'user_id' not in session or session['role'] != 'teacher':
        return redirect(url_for('login'))
    
    # Get all students
    students = User.query.filter_by(role='student').all()
    
    # Get all attempts
    attempts = QuizAttempt.query.all()
    
    # Calculate statistics
    total_students = len(students)
    total_attempts = len(attempts)
    correct_attempts = sum(1 for a in attempts if a.is_correct)
    class_accuracy = (correct_attempts / total_attempts * 100) if total_attempts > 0 else 0
    total_points = sum(a.points_earned for a in attempts)
    
    # Calculate student performance
    student_performance = []
    for student in students:
        student_attempts = QuizAttempt.query.filter_by(user_id=student.id).all()
        student_total = len(student_attempts)
        student_correct = sum(1 for a in student_attempts if a.is_correct)
        student_accuracy = (student_correct / student_total * 100) if student_total > 0 else 0
        
        student_performance.append({
            'id': student.id,
            'name': student.full_name,
            'email': student.email,
            'total_attempts': student_total,
            'correct_attempts': student_correct,
            'accuracy': round(student_accuracy, 1)
        })
    
    return render_template('teacher_dashboard.html',
                         total_students=total_students,
                         total_attempts=total_attempts,
                         class_accuracy=round(class_accuracy, 1),
                         total_points=total_points,
                         student_performance=student_performance)

@app.route('/admin/dashboard')
def admin_dashboard():
    if 'user_id' not in session or session['role'] != 'admin':
        return redirect(url_for('login'))
    
    # Get all users
    users = User.query.all()
    questions = Question.query.all()
    attempts = QuizAttempt.query.all()
    
    # Calculate statistics
    total_users = len(users)
    total_questions = len(questions)
    total_attempts = len(attempts)
    correct_attempts = sum(1 for a in attempts if a.is_correct)
    system_accuracy = (correct_attempts / total_attempts * 100) if total_attempts > 0 else 0
    
    # Users by role
    students = User.query.filter_by(role='student').count()
    teachers = User.query.filter_by(role='teacher').count()
    admins = User.query.filter_by(role='admin').count()
    
    # Get question statistics
    question_stats = calculate_question_stats()
    
    return render_template('admin_dashboard.html',
                         total_users=total_users,
                         total_questions=total_questions,
                         total_attempts=total_attempts,
                         system_accuracy=round(system_accuracy, 1),
                         students=students,
                         teachers=teachers,
                         admins=admins,
                         question_stats=question_stats,
                         users=users)

@app.route('/quiz/<operation>')
def quiz(operation):
    if 'user_id' not in session or session['role'] != 'student':
        return redirect(url_for('login'))
    
    # Get user
    user = User.query.get(session['user_id'])
    if not user:
        return redirect(url_for('login'))
    
    # Get questions from database for this operation
    questions = Question.query.filter_by(operation=operation).limit(10).all()
    
    # If no questions in database, generate sample questions
    if not questions:
        sample_questions = generate_sample_questions(operation, 10)
        return render_template('quiz.html', 
                             operation=operation,
                             questions=sample_questions,
                             user=user)
    
    # Convert SQLAlchemy objects to dictionaries for JSON serialization
    questions_list = []
    for q in questions:
        questions_list.append({
            'id': q.id,
            'question_text': q.question_text,
            'operation': q.operation,
            'difficulty': q.difficulty,
            'correct_answer': q.correct_answer,
            'explanation': q.explanation or f"The correct answer is {q.correct_answer}"
        })
    
    return render_template('quiz.html', 
                         operation=operation,
                         questions=questions_list,
                         user=user)

@app.route('/api/submit_answer', methods=['POST'])
def submit_answer():
    if 'user_id' not in session:
        return jsonify({'error': 'Not authenticated'}), 401
    
    data = request.json
    user_id = session['user_id']
    question_id = data.get('question_id')
    user_answer = data.get('answer')
    operation = data.get('operation')
    difficulty = data.get('difficulty', 'easy')
    
    # Get question from database
    question = Question.query.get(question_id)
    if not question:
        # If question not in database, use provided data
        correct_answer = data.get('correct_answer')
        explanation = data.get('explanation', f"The correct answer is {correct_answer}")
        is_correct = float(user_answer) == float(correct_answer)
    else:
        # Check answer against database
        correct_answer = question.correct_answer
        explanation = question.explanation or f"The correct answer is {correct_answer}"
        is_correct = float(user_answer) == float(correct_answer)
    
    # Calculate points based on difficulty
    points_map = {'easy': 10, 'medium': 20, 'hard': 30}
    points_earned = points_map.get(difficulty, 10) if is_correct else 0
    
    # Save attempt to database
    attempt = QuizAttempt(
        user_id=user_id,
        operation=operation,
        question_id=question_id if question else None,
        user_answer=user_answer,
        is_correct=is_correct,
        difficulty=difficulty,
        points_earned=points_earned
    )
    db.session.add(attempt)
    db.session.commit()
    
    return jsonify({
        'is_correct': is_correct,
        'correct_answer': correct_answer,
        'explanation': explanation,
        'points_earned': points_earned
    })

@app.route('/results')
def results():
    if 'user_id' not in session:
        return redirect(url_for('login'))
    
    # Get user
    user = User.query.get(session['user_id'])
    
    # Get last quiz attempt
    last_attempt = QuizAttempt.query.filter_by(
        user_id=session['user_id']
    ).order_by(QuizAttempt.timestamp.desc()).first()
    
    if not last_attempt:
        return redirect(url_for('student_dashboard'))
    
    # Get recent attempts for this operation (last 10)
    recent_attempts = QuizAttempt.query.filter_by(
        user_id=session['user_id'],
        operation=last_attempt.operation
    ).order_by(QuizAttempt.timestamp.desc()).limit(10).all()
    
    # Calculate quiz results
    total_questions = len(recent_attempts)
    correct_answers = sum(1 for a in recent_attempts if a.is_correct)
    accuracy = (correct_answers / total_questions * 100) if total_questions > 0 else 0
    total_points = sum(a.points_earned for a in recent_attempts)
    
    return render_template('results.html',
                         operation=last_attempt.operation,
                         total_questions=total_questions,
                         correct_answers=correct_answers,
                         accuracy=round(accuracy, 1),
                         total_points=total_points,
                         recent_attempts=recent_attempts,
                         user=user)

@app.route('/teacher/questions', methods=['GET', 'POST'])
def manage_questions():
    if 'user_id' not in session or session['role'] != 'teacher':
        return redirect(url_for('login'))
    
    if request.method == 'POST':
        # Add new question
        question_text = request.form.get('question_text')
        operation = request.form.get('operation')
        difficulty = request.form.get('difficulty')
        correct_answer = request.form.get('correct_answer')
        explanation = request.form.get('explanation')
        
        new_question = Question(
            question_text=question_text,
            operation=operation,
            difficulty=difficulty,
            correct_answer=float(correct_answer),
            explanation=explanation,
            created_by=session['user_id']
        )
        
        db.session.add(new_question)
        db.session.commit()
        flash('Question added successfully!', 'success')
        return redirect(url_for('manage_questions'))
    
    # Get teacher's questions
    teacher_questions = Question.query.filter_by(created_by=session['user_id']).all()
    return render_template('manage_questions.html', questions=teacher_questions)

@app.route('/api/questions/<int:question_id>', methods=['DELETE'])
def delete_question(question_id):
    if 'user_id' not in session or session['role'] not in ['teacher', 'admin']:
        return jsonify({'error': 'Unauthorized'}), 401
    
    question = Question.query.get(question_id)
    if not question:
        return jsonify({'error': 'Question not found'}), 404
    
    # Check permission
    user = User.query.get(session['user_id'])
    if user.role == 'teacher' and question.created_by != user.id:
        return jsonify({'error': 'You can only delete your own questions'}), 403
    
    db.session.delete(question)
    db.session.commit()
    
    return jsonify({'success': True})

# ==================== EDIT QUESTION ROUTE ====================

@app.route('/api/question/<int:question_id>', methods=['PUT'])
def update_question(question_id):
    if 'user_id' not in session or session['role'] not in ['teacher', 'admin']:
        return jsonify({'error': 'Unauthorized'}), 401
    
    question = Question.query.get(question_id)
    if not question:
        return jsonify({'error': 'Question not found'}), 404
    
    # Check permission
    user = User.query.get(session['user_id'])
    if user.role == 'teacher' and question.created_by != user.id:
        return jsonify({'error': 'You can only edit your own questions'}), 403
    
    data = request.json
    
    # Update question fields
    if 'question_text' in data:
        question.question_text = data['question_text']
    if 'correct_answer' in data:
        question.correct_answer = data['correct_answer']
    if 'operation' in data:
        question.operation = data['operation']
    if 'difficulty' in data:
        question.difficulty = data['difficulty']
    if 'explanation' in data:
        question.explanation = data['explanation']
    
    db.session.commit()
    
    return jsonify({'success': True, 'message': 'Question updated successfully'})

# ==================== END EDIT QUESTION ROUTE ====================

@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('home'))

# ==================== ADMIN USER MANAGEMENT ROUTES ====================

@app.route('/admin/users')
def admin_users():
    if 'user_id' not in session or session['role'] != 'admin':
        return redirect(url_for('login'))
    
    users = User.query.all()
    return render_template('admin_users.html', users=users)

@app.route('/api/user', methods=['POST'])
def add_user():
    if 'user_id' not in session or session['role'] != 'admin':
        return jsonify({'error': 'Unauthorized'}), 401
    
    data = request.json
    full_name = data.get('full_name', '').strip()
    email = data.get('email', '').strip()
    role = data.get('role', 'student')
    age = data.get('age')
    
    # Validation
    if not full_name or not email:
        return jsonify({'error': 'Name and email are required'}), 400
    
    # Check if name exists
    existing_name = User.query.filter(User.full_name.ilike(full_name)).first()
    if existing_name:
        return jsonify({'error': 'Name already exists'}), 400
    
    # Check if email exists
    existing_email = User.query.filter_by(email=email).first()
    if existing_email:
        return jsonify({'error': 'Email already exists'}), 400
    
    # Create user
    new_user = User(
        full_name=full_name,
        email=email,
        role=role,
        age=age if role == 'student' else None
    )
    
    db.session.add(new_user)
    db.session.commit()
    
    return jsonify({
        'success': True,
        'user': {
            'id': new_user.id,
            'full_name': new_user.full_name,
            'email': new_user.email,
            'role': new_user.role,
            'age': new_user.age
        }
    })

@app.route('/api/user/<int:user_id>', methods=['PUT'])
def update_user(user_id):
    if 'user_id' not in session or session['role'] != 'admin':
        return jsonify({'error': 'Unauthorized'}), 401
    
    data = request.json
    user = User.query.get(user_id)
    
    if not user:
        return jsonify({'error': 'User not found'}), 404
    
    # Update user fields
    if 'full_name' in data:
        # Check if new name already exists (except current user)
        existing = User.query.filter(
            User.full_name.ilike(data['full_name']),
            User.id != user_id
        ).first()
        if existing:
            return jsonify({'error': 'Name already exists'}), 400
        user.full_name = data['full_name']
    
    if 'email' in data:
        # Check if email already exists (except current user)
        existing = User.query.filter(
            User.email == data['email'],
            User.id != user_id
        ).first()
        if existing:
            return jsonify({'error': 'Email already exists'}), 400
        user.email = data['email']
    
    if 'role' in data:
        user.role = data['role']
    
    if 'age' in data:
        user.age = data['age'] if data['age'] else None
    
    db.session.commit()
    
    return jsonify({
        'success': True,
        'user': {
            'id': user.id,
            'full_name': user.full_name,
            'email': user.email,
            'role': user.role,
            'age': user.age
        }
    })

@app.route('/api/user/<int:user_id>', methods=['DELETE'])
def delete_user(user_id):
    if 'user_id' not in session or session['role'] != 'admin':
        return jsonify({'error': 'Unauthorized'}), 401
    
    # Cannot delete yourself
    if user_id == session['user_id']:
        return jsonify({'error': 'You cannot delete your own account'}), 400
    
    user = User.query.get(user_id)
    
    if not user:
        return jsonify({'error': 'User not found'}), 404
    
    # Delete user's quiz attempts first (cascade)
    QuizAttempt.query.filter_by(user_id=user_id).delete()
    
    # Delete user's questions if teacher
    if user.role == 'teacher':
        Question.query.filter_by(created_by=user_id).delete()
    
    # Delete user
    db.session.delete(user)
    db.session.commit()
    
    return jsonify({'success': True, 'message': f'User {user.full_name} deleted successfully'})

# ==================== INITIALIZE DATABASE ====================

def init_database():
    """Initialize database with sample data"""
    with app.app_context():
        db.create_all()
        
        # Check if we need to add sample users
        if User.query.count() == 0:
            print("🔄 Initializing database with sample data...")
            
            # Add sample users
            sample_users = [
                User(full_name='John Doe', email='john.doe@school.com', role='student', age=8),
                User(full_name='Jane Smith', email='jane.smith@school.com', role='student', age=7),
                User(full_name='Ali Hassan', email='ali.hassan@school.com', role='student', age=9),
                User(full_name='Maria Garcia', email='maria.garcia@school.com', role='student', age=6),
                User(full_name='Emily Johnson', email='emily.johnson@school.com', role='teacher'),
                User(full_name='Michael Chen', email='michael.chen@school.com', role='teacher'),
                User(full_name='Sarah Administrator', email='admin@smartmath.com', role='admin')
            ]
            
            for user in sample_users:
                db.session.add(user)
            
            db.session.commit()
            
            # Add sample questions
            operations = ['addition', 'subtraction', 'multiplication', 'division']
            
            for op in operations:
                sample_questions = generate_sample_questions(op, 10)
                for i, q_data in enumerate(sample_questions):
                    question = Question(
                        question_text=q_data['question_text'],
                        operation=op,
                        difficulty=q_data['difficulty'],
                        correct_answer=q_data['correct_answer'],
                        explanation=q_data['explanation'],
                        created_by=5  # Teacher ID (Emily Johnson)
                    )
                    db.session.add(question)
            
            db.session.commit()
            print("✅ Database initialized with sample data!")

# ==================== RUN APPLICATION ====================

if __name__ == '__main__':
    # Initialize database
    init_database()
    
    # Run Flask app
    print("\n" + "="*50)
    print("🚀 Starting SmartMath Application...")
    print("🌐 Open your browser and go to: http://localhost:5000")
    print("="*50 + "\n")
    
    print("📊 Demo Accounts:")
    print("   👨‍🎓 Students: John Doe, Jane Smith, Ali Hassan, Maria Garcia")
    print("   👨‍🏫 Teachers: Emily Johnson, Michael Chen")
    print("   🔧 Admin: Sarah Administrator")
    print("\n🔑 Login with name only (case-insensitive)")
    print("="*50 + "\n")
    
    app.run(debug=True, port=5000)