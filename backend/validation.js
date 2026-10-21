// Input checks that run before anything is written to the database (synopsis 8.2, 9.3)

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SIGNUP_ROLES = ['student', 'mentor']; // admin accounts are never created through sign up

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

// Returns { errors, data }. errors is empty when the input is valid; data holds the cleaned values.
function validateRegistration(body = {}) {
  const errors = [];
  const data = {
    name: text(body.name),
    email: text(body.email).toLowerCase(),
    password: typeof body.password === 'string' ? body.password : '',
    role: text(body.role) || 'student',
    college_name: text(body.college_name) || null,
  };

  if (data.name.length < 2 || data.name.length > 100) {
    errors.push('Name must be between 2 and 100 characters');
  }
  if (!EMAIL_RE.test(data.email) || data.email.length > 150) {
    errors.push('Enter a valid email address');
  }
  if (data.password.length < 8 || !/[A-Za-z]/.test(data.password) || !/[0-9]/.test(data.password)) {
    errors.push('Password must be at least 8 characters and include a letter and a number');
  }
  if (!SIGNUP_ROLES.includes(data.role)) {
    errors.push('Role must be student or mentor');
  }
  if (data.college_name && data.college_name.length > 150) {
    errors.push('College name must be 150 characters or fewer');
  }

  if (data.role === 'student') {
    data.course = text(body.course) || null;
    data.semester = text(body.semester) || null;
    data.roll_no = text(body.roll_no) || null;
    if (data.course && data.course.length > 50) errors.push('Course must be 50 characters or fewer');
    if (data.semester && data.semester.length > 20) errors.push('Semester must be 20 characters or fewer');
    if (data.roll_no && data.roll_no.length > 50) errors.push('Roll number must be 50 characters or fewer');
  } else if (data.role === 'mentor') {
    data.expertise = text(body.expertise) || null;
    data.designation = text(body.designation) || null;
    if (data.expertise && data.expertise.length > 150) errors.push('Expertise must be 150 characters or fewer');
    if (data.designation && data.designation.length > 100) {
      errors.push('Designation must be 100 characters or fewer');
    }
  }

  return { errors, data };
}

// Checks the details a student enters when creating their project
function validateProject(body = {}) {
  const errors = [];
  const data = {
    title: text(body.title),
    domain: text(body.domain) || null,
    description: text(body.description) || null,
  };
  if (data.title.length < 3 || data.title.length > 200) {
    errors.push('Project title must be between 3 and 200 characters');
  }
  if (data.domain && data.domain.length > 100) errors.push('Domain must be 100 characters or fewer');
  if (data.description && data.description.length > 2000) {
    errors.push('Description must be 2000 characters or fewer');
  }
  return { errors, data };
}

// Checks a mentor's decision on a submitted stage
function validateReview(body = {}) {
  const errors = [];
  const data = { decision: text(body.decision), remarks: text(body.remarks) || null };
  if (!['approve', 'revision'].includes(data.decision)) {
    errors.push('Decision must be approve or revision');
  }
  if (data.decision === 'revision' && (!data.remarks || data.remarks.length < 3)) {
    errors.push('Please tell the student what to change');
  }
  if (data.remarks && data.remarks.length > 1000) errors.push('Remarks must be 1000 characters or fewer');
  return { errors, data };
}

// Checks a question a student posts in the Q&A forum
function validateQuestion(body = {}) {
  const errors = [];
  const data = { title: text(body.title), description: text(body.description) };
  if (data.title.length < 5 || data.title.length > 200) {
    errors.push('Question title must be between 5 and 200 characters');
  }
  if (data.description.length < 10 || data.description.length > 5000) {
    errors.push('Please describe your question in 10 to 5000 characters');
  }
  return { errors, data };
}

// Checks an answer to a question
function validateAnswer(body = {}) {
  const errors = [];
  const data = { answer_text: text(body.answer_text) };
  if (data.answer_text.length < 2 || data.answer_text.length > 5000) {
    errors.push('Answer must be between 2 and 5000 characters');
  }
  return { errors, data };
}

const RESOURCE_TYPES = ['article', 'video', 'document', 'project'];
const STAGE_NAMES = ['Topic', 'Synopsis', 'Development', 'Report', 'Viva'];

// Checks a learning resource. A link is required unless a file was uploaded with it.
function validateResource(body = {}, hasFile = false) {
  const errors = [];
  const data = {
    title: text(body.title),
    resource_type: text(body.resource_type),
    stage: text(body.stage) || null,
    url: text(body.url) || null,
  };
  if (data.title.length < 3 || data.title.length > 200) {
    errors.push('Title must be between 3 and 200 characters');
  }
  if (!RESOURCE_TYPES.includes(data.resource_type)) {
    errors.push('Type must be article, video, document or project');
  }
  if (data.stage && !STAGE_NAMES.includes(data.stage)) errors.push('Unknown project stage');
  if (!hasFile) {
    if (!data.url) errors.push('Add a link or upload a file');
    else if (!/^https?:\/\/\S+$/i.test(data.url) || data.url.length > 255) {
      errors.push('Link must start with http:// or https://');
    }
  }
  return { errors, data };
}

module.exports = {
  validateRegistration,
  validateProject,
  validateReview,
  validateQuestion,
  validateAnswer,
  validateResource,
};
