-- mentor.com — demo data for development and the project demo
-- Run after schema.sql:  mysql -u root -p < seed.sql
--
-- Every demo account below uses the password:  Demo@1234
--   admin@example.com          (admin)
--   kavita.rao@example.com     (mentor)
--   arjun.mehta@example.com    (mentor)
--   aarav@example.com          (student)  ... and diya / rohan / sneha / karan @example.com

USE mentor_com;
SET NAMES utf8mb4;

INSERT INTO users (user_id, name, email, password_hash, role, college_name) VALUES
  (1, 'Platform Admin',    'admin@example.com',       '$2b$10$3ZBcQWj9NCWzm2BIHks5Ieckr7rN4NkfYhj1m/nBgqH5XtoJKqT.K', 'admin',   NULL),
  (2, 'Dr. Kavita Rao',    'kavita.rao@example.com',  '$2b$10$3ZBcQWj9NCWzm2BIHks5Ieckr7rN4NkfYhj1m/nBgqH5XtoJKqT.K', 'mentor',  'Sample Institute of Technology'),
  (3, 'Prof. Arjun Mehta', 'arjun.mehta@example.com', '$2b$10$3ZBcQWj9NCWzm2BIHks5Ieckr7rN4NkfYhj1m/nBgqH5XtoJKqT.K', 'mentor',  'Sample Institute of Technology'),
  (4, 'Aarav Sharma',      'aarav@example.com',       '$2b$10$3ZBcQWj9NCWzm2BIHks5Ieckr7rN4NkfYhj1m/nBgqH5XtoJKqT.K', 'student', 'Sample Institute of Technology'),
  (5, 'Diya Patel',        'diya@example.com',        '$2b$10$3ZBcQWj9NCWzm2BIHks5Ieckr7rN4NkfYhj1m/nBgqH5XtoJKqT.K', 'student', 'Sample Institute of Technology'),
  (6, 'Rohan Verma',       'rohan@example.com',       '$2b$10$3ZBcQWj9NCWzm2BIHks5Ieckr7rN4NkfYhj1m/nBgqH5XtoJKqT.K', 'student', 'Sample Institute of Technology'),
  (7, 'Sneha Iyer',        'sneha@example.com',       '$2b$10$3ZBcQWj9NCWzm2BIHks5Ieckr7rN4NkfYhj1m/nBgqH5XtoJKqT.K', 'student', 'Sample Institute of Technology'),
  (8, 'Karan Singh',       'karan@example.com',       '$2b$10$3ZBcQWj9NCWzm2BIHks5Ieckr7rN4NkfYhj1m/nBgqH5XtoJKqT.K', 'student', 'Sample Institute of Technology');

INSERT INTO mentors (mentor_id, user_id, expertise, designation) VALUES
  (1, 2, 'Web Development, Databases', 'Associate Professor'),
  (2, 3, 'Machine Learning, Python',   'Assistant Professor');

INSERT INTO students (student_id, user_id, course, semester, roll_no) VALUES
  (1, 4, 'MCA',    '4', 'MCA2024001'),
  (2, 5, 'MCA',    '4', 'MCA2024002'),
  (3, 6, 'BCA',    '6', 'BCA2023015'),
  (4, 7, 'B.Tech', '8', 'BT2022044'),
  (5, 8, 'BCA',    '6', 'BCA2023021');

-- progress_percent = approved stages x 20
INSERT INTO projects (project_id, student_id, mentor_id, title, domain, description, status, progress_percent) VALUES
  (1, 1, 1,    'Online Library Management System', 'Web Development',
   'Web portal for issuing, returning and searching books with fine calculation.',
   'Project Development', 40),
  (2, 2, 1,    'Hospital Appointment Booking Portal', 'Web Development',
   'Patients book doctor appointments online and receive slot confirmations.',
   'Synopsis Submitted', 20),
  (3, 3, 2,    'Crop Disease Detection using CNN', 'Machine Learning',
   'Detects common leaf diseases from photos using a convolutional neural network.',
   'Project Completed', 100),
  (4, 4, NULL, 'Smart Attendance using Face Recognition', 'Machine Learning',
   'Marks classroom attendance automatically from a camera feed.',
   'Topic Selection', 0),
  (5, 5, 2,    'Expense Tracker with Budget Alerts', 'Web Development',
   'Tracks daily expenses by category and alerts users when a budget is exceeded.',
   'Project Completed', 100);

INSERT INTO project_progress (project_id, stage, status, remarks) VALUES
  (1, 'Topic',       'Approved',    'Good, practical topic.'),
  (1, 'Synopsis',    'Approved',    'Synopsis approved. Start with the database design.'),
  (1, 'Development', 'In Progress', NULL),
  (1, 'Report',      'Pending',     NULL),
  (1, 'Viva',        'Pending',     NULL),

  (2, 'Topic',       'Approved',    'Topic approved.'),
  (2, 'Synopsis',    'Submitted',   NULL),
  (2, 'Development', 'Pending',     NULL),
  (2, 'Report',      'Pending',     NULL),
  (2, 'Viva',        'Pending',     NULL),

  (3, 'Topic',       'Approved',    'Relevant problem for farmers.'),
  (3, 'Synopsis',    'Approved',    'Well-defined dataset and scope.'),
  (3, 'Development', 'Approved',    'Model accuracy is good.'),
  (3, 'Report',      'Approved',    'Report is well structured.'),
  (3, 'Viva',        'Approved',    'Excellent demo and clear answers.'),

  (4, 'Topic',       'In Progress', NULL),
  (4, 'Synopsis',    'Pending',     NULL),
  (4, 'Development', 'Pending',     NULL),
  (4, 'Report',      'Pending',     NULL),
  (4, 'Viva',        'Pending',     NULL),

  (5, 'Topic',       'Approved',    'Useful everyday application.'),
  (5, 'Synopsis',    'Approved',    'Approved.'),
  (5, 'Development', 'Approved',    'All features working.'),
  (5, 'Report',      'Approved',    'Good screenshots and test cases.'),
  (5, 'Viva',        'Approved',    'Confident presentation.');

INSERT INTO resources (title, resource_type, stage, url, uploaded_by) VALUES
  ('React — Quick Start',                     'article',  'Development', 'https://react.dev/learn',                           2),
  ('Express.js Routing Guide',                'article',  'Development', 'https://expressjs.com/en/guide/routing.html',       2),
  ('MySQL Reference Manual',                  'document', 'Development', 'https://dev.mysql.com/doc/refman/8.0/en/',          1),
  ('OWASP Top Ten Web Security Risks',        'article',  'Development', 'https://owasp.org/www-project-top-ten/',            1),
  ('Git and GitHub — Getting Started',        'document', 'Development', 'https://docs.github.com/en/get-started',            3),
  ('UML Diagrams Reference',                  'article',  'Synopsis',    'https://www.uml-diagrams.org/',                     3),
  ('Writing a Project Report with Overleaf',  'document', 'Report',      'https://www.overleaf.com/learn',                    2),
  ('Crop Disease Detection — Sample Project', 'project',  'Report',      NULL,                                                3),
  ('Expense Tracker — Sample Project',        'project',  'Report',      NULL,                                                3);

INSERT INTO questions (question_id, student_id, title, description) VALUES
  (1, 1, 'How should I structure my Express routes?',
   'My server.js is getting long. Should I split the routes into separate files?'),
  (2, 2, 'What should the synopsis include for a web project?',
   'My guide asked for DFD and ER diagrams. What else is usually expected in the synopsis?'),
  (3, 4, 'Is face recognition too complex for a final-year project?',
   'I am worried about the time needed to train a model. Are there pre-trained options I can use?');

-- Question 3 is left unanswered on purpose (shows up as an unresolved doubt)
INSERT INTO answers (question_id, user_id, answer_text) VALUES
  (1, 2, 'Yes. Create a routes folder with one file per module (auth, projects, questions) and mount each one in app.js with app.use().'),
  (1, 5, 'I did the same in my project. It also made testing each module much easier.'),
  (2, 2, 'Problem statement, objectives, scope, requirements, ER diagram, DFDs, database design and a Gantt chart are the usual sections.');

INSERT INTO notifications (user_id, message, is_read) VALUES
  (4, 'Your Synopsis stage was approved by Dr. Kavita Rao.', TRUE),
  (4, 'New answer on your question: How should I structure my Express routes?', FALSE),
  (5, 'Your Topic stage was approved by Dr. Kavita Rao.', TRUE),
  (2, 'Diya Patel submitted the Synopsis stage for review.', FALSE),
  (7, 'Welcome to mentor.com! Start by adding your project topic.', FALSE),
  (1, 'Project "Smart Attendance using Face Recognition" is waiting for a mentor.', FALSE);
