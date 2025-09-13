const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const User = require('../models/User');
const Student = require('../models/Student');
const Application = require('../models/Application');
const Job = require('../models/Job');

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_change_me';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

// Update account schema
const updateAccountSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newEmail: z.string().email('Please enter a valid email address').toLowerCase().trim().optional(),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128, 'New password must be less than 128 characters').optional()
}).refine((data) => data.newEmail || data.newPassword, {
  message: 'At least one field (email or password) must be provided for update',
  path: ['newEmail']
});

// Student registration schema
const studentRegisterSchema = z.object({
  firstName: z.string().min(2, 'First name must be at least 2 characters').max(50, 'First name must be less than 50 characters'),
  lastName: z.string().min(2, 'Last name must be at least 2 characters').max(50, 'Last name must be less than 50 characters'),
  email: z.string().email('Please enter a valid email address').toLowerCase().trim(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128, 'Password must be less than 128 characters'),
  confirmPassword: z.string().min(8, 'Confirm password must be at least 8 characters').max(128, 'Confirm password must be less than 128 characters'),
  rollNo: z.string().min(1, 'Roll number is required').max(20, 'Roll number must be less than 20 characters'),
  course: z.enum(['MSc.CS', 'MSc.AIML', 'MCA'], 'Please select a valid course'),
  track: z.string().optional(),
  contact: z.string().min(10, 'Contact number must be at least 10 digits').max(15, 'Contact number must be less than 15 digits')
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword']
}).refine((data) => {
  if (data.course === 'MSc.CS' && !data.track) {
    return false;
  }
  return true;
}, {
  message: 'Track is required for MSc.CS',
  path: ['track']
});

// Student registration
exports.registerStudent = async (req, res) => {
  try {
    const payload = studentRegisterSchema.parse(req.body);

    // Check if user already exists
    const existingUser = await User.findOne({ email: payload.email });
    if (existingUser) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    // Check if rollNo already exists
    const existingStudent = await Student.findOne({ rollNo: payload.rollNo });
    if (existingStudent) {
      return res.status(409).json({ error: 'Roll number already registered' });
    }

    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(payload.password, saltRounds);

    // Create user
    const user = await User.create({
      firstName: payload.firstName,
      lastName: payload.lastName,
      name: `${payload.firstName} ${payload.lastName}`, // Keep for backward compatibility
      email: payload.email,
      passwordHash,
      role: 'student'
    });

    // Create student profile - make sure to use user._id
    const student = await Student.create({
      user: user._id,
      rollNo: payload.rollNo,
      course: payload.course,
      track: payload.track,
      contact: payload.contact
    });

    console.log('Created student profile:', student);

    const token = jwt.sign({
      id: user._id,
      email: user.email,
      role: user.role
    }, JWT_SECRET, {
      expiresIn: JWT_EXPIRES_IN
    });

    return res.status(201).json({
      message: 'Student registered successfully',
      token,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        name: user.name,
        email: user.email,
        role: user.role,
        student: student
      }
    });
  } catch (err) {
    console.error('Registration error:', err);

    if (err.name === 'MongoError' && err.code === 11000) {
      await User.deleteOne({ email: req.body.email });
      return res.status(409).json({ error: 'Roll number or email already exists' });
    }

    if (err instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: err.flatten() });
    }

    return res.status(500).json({ error: 'Internal server error' });
  }
};

// Get student profile
exports.getStudentProfile = async (req, res) => {
  try {
    console.log('Fetching profile for user ID:', req.user.id);

    const student = await Student.findOne({ user: req.user.id })
      .populate('user', 'firstName lastName name email role');

    if (!student) {
      console.log('No student profile found for user:', req.user.id);
      return res.status(404).json({ error: 'Student profile not found' });
    }

    res.json(student);
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Update student profile (auto-create if missing) - FIXED VERSION
exports.updateStudentProfile = async (req, res) => {
  try {
    console.log('=== UPDATE PROFILE REQUEST ===');
    console.log('Authenticated user:', req.user);
    console.log('Request body:', req.body);

    // Get user details to ensure user exists
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const allowedUpdates = [
      'skills', 'projects', 'certifications', 'achievements',
      'linkedin', 'github', 'resume', 'profilePicture', 'contact', 'cgpa'
    ];
    
    const updates = {};
    for (const field of allowedUpdates) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
        console.log(`Updating field ${field}:`, req.body[field]);
      }
    }

    // Find or create student profile
    let student = await Student.findOne({ user: req.user.id });

    if (!student) {
      console.log('No student profile found, creating one automatically...');
      
      // Create new student profile with basic data
      student = new Student({
        user: req.user.id,
        rollNo: `TEMP-${Date.now()}`,
        course: 'BSc.CS',
        branch: 'WD',
        year: '1st',
        cgpa: updates.cgpa || 0,
        contact: updates.contact || 'Not provided',
        skills: updates.skills || [],
        projects: updates.projects || [],
        certifications: updates.certifications || [],
        achievements: updates.achievements || [],
        linkedin: updates.linkedin || '',
        github: updates.github || ''
      });
    } else {
      // Update existing student profile
      Object.keys(updates).forEach(key => {
        student[key] = updates[key];
      });
    }

    // Save the student (either new or updated)
    await student.save();

    // Populate user data for response
    const populatedStudent = await Student.findById(student._id)
      .populate('user', 'name email');

    console.log('Profile updated/created successfully:', populatedStudent);
    
    res.json({ 
      message: 'Profile updated successfully', 
      student: populatedStudent 
    });

  } catch (error) {
    console.error('=== UPDATE PROFILE ERROR ===', error);
    res.status(500).json({ 
      error: 'Internal server error', 
      message: error.message 
    });
  }
};

// Apply for job
exports.applyForJob = async (req, res) => {
  try {
    const { jobId, formResponses } = req.body;
    const userId = req.user.id;

    console.log('Apply for job request:', { jobId, userId });

    const student = await Student.findOne({ user: userId }).populate('user');
    if (!student) {
      return res.status(404).json({ error: 'Student profile not found. Please complete your profile first.' });
    }

    const job = await Job.findById(jobId);
    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }

    const existingApplication = await Application.findOne({
      job: jobId,
      student: student._id
    });

    if (existingApplication) {
      return res.status(409).json({ error: 'You have already applied for this job' });
    }

    const application = new Application({
      job: jobId,
      student: student._id,
      applicantName: student.user.name,
      applicantEmail: student.user.email,
      applicantPhone: student.contact,
      applicantCourse: student.course,
      applicantYear: student.year,
      applicantBranch: student.branch,
      formResponses: formResponses || [],
      status: 'Pending'
    });

    await application.save();

    student.appliedJobs = student.appliedJobs || [];
    student.appliedJobs.push(jobId);
    await student.save();

    job.applicants = job.applicants || [];
    job.applicants.push(student._id);
    await job.save();

    res.status(201).json({
      message: 'Application submitted successfully',
      application: {
        id: application._id,
        job: jobId,
        status: application.status,
        appliedAt: application.appliedAt
      }
    });
  } catch (error) {
    console.error('Apply for job error:', error);
    res.status(500).json({ error: 'Internal server error', message: error.message });
  }
};

// ✅ ADDED: Get student's applications - THIS WAS MISSING!
// ✅ ADD THIS FUNCTION IF IT'S MISSING
exports.getStudentApplications = async (req, res) => {
  try {
    console.log('Fetching applications for user:', req.user.id);
    
    // Find student profile
    const student = await Student.findOne({ user: req.user.id });
    if (!student) {
      console.log('Student profile not found for user:', req.user.id);
      return res.status(404).json({ error: 'Student profile not found' });
    }

    // Find applications for this student
    const applications = await Application.find({ student: student._id })
      .populate('job', 'companyName position salaryPackage location')
      .sort({ appliedAt: -1 });

    console.log(`Found ${applications.length} applications for student ${student._id}`);
    res.json(applications);

  } catch (error) {
    console.error('Get applications error:', error);
    res.status(500).json({ error: 'Internal server error', message: error.message });
  }
};

// Get eligible jobs
exports.getEligibleJobs = async (req, res) => {
  try {
    const student = await Student.findOne({ user: req.user.id });
    if (!student) {
      return res.status(404).json({ error: 'Student profile not found' });
    }

    const jobs = await Job.find({
      $and: [
        {
          $or: [
            { eligibleCourses: { $in: [student.course] } },
            { eligibleCourses: { $size: 0 } }
          ]
        },
        {
          $or: [
            { eligibleBranches: { $in: [student.branch] } },
            { eligibleBranches: { $size: 0 } }
          ]
        },
        {
          $or: [
            { eligibleYears: { $in: [student.year] } },
            { eligibleYears: { $size: 0 } }
          ]
        }
      ]
    }).sort({ createdAt: -1 });

    res.json(jobs);
  } catch (error) {
    console.error('Get eligible jobs error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Create student profile manually
exports.createStudentProfile = async (req, res) => {
  try {
    const { rollNo, course, branch, year, cgpa, contact } = req.body;

    const existingStudent = await Student.findOne({ user: req.user.id });
    if (existingStudent) {
      return res.status(409).json({ error: 'Student profile already exists' });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const student = await Student.create({
      user: req.user.id,
      rollNo: rollNo || `TEMP-${Date.now()}`,
      course: course || 'BSc.CS',
      branch: branch || 'WD',
      year: year || '1st',
      cgpa: cgpa || 0,
      contact: contact || 'Not provided',
      skills: [],
      projects: [],
      certifications: [],
      achievements: []
    });

    const populatedStudent = await Student.findById(student._id)
      .populate('user', 'name email role');

    res.status(201).json(populatedStudent);
  } catch (error) {
    console.error('Create profile error:', error);

    if (error.code === 11000 && error.keyPattern && error.keyPattern.rollNo) {
      return res.status(409).json({ error: 'Roll number already exists' });
    }

    res.status(500).json({ error: 'Internal server error' });
  }
};

// Update account (email and/or password)
exports.updateAccount = async (req, res) => {
  try {
    const payload = updateAccountSchema.parse(req.body);
    const studentId = req.user.id;

    // Find the student and populate user
    const student = await Student.findOne({ user: studentId }).populate('user');
    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }

    // Verify current password
    const isCurrentPasswordValid = await bcrypt.compare(payload.currentPassword, student.user.passwordHash);
    if (!isCurrentPasswordValid) {
      return res.status(401).json({ error: 'Invalid current password' });
    }

    const updateFields = {};

    // Handle email update
    if (payload.newEmail) {
      // Check if new email is different from current
      if (payload.newEmail === student.user.email) {
        return res.status(400).json({ error: 'New email must be different from current email' });
      }

      // Check if new email already exists
      const existingUser = await User.findOne({ email: payload.newEmail });
      if (existingUser) {
        return res.status(409).json({ error: 'Email already exists' });
      }

      updateFields.email = payload.newEmail;
    }

    // Handle password update
    if (payload.newPassword) {
      // Check if new password is different from current
      const isSamePassword = await bcrypt.compare(payload.newPassword, student.user.passwordHash);
      if (isSamePassword) {
        return res.status(400).json({ error: 'New password must be different from current password' });
      }

      // Hash new password
      const saltRounds = 10;
      const newPasswordHash = await bcrypt.hash(payload.newPassword, saltRounds);
      updateFields.passwordHash = newPasswordHash;
    }

    // Update user fields
    if (Object.keys(updateFields).length > 0) {
      await User.findByIdAndUpdate(student.user._id, updateFields);
    }

    res.json({ 
      message: 'Account updated successfully',
      updatedFields: Object.keys(updateFields)
    });
  } catch (error) {
    console.error('Update account error:', error);

    if (error.name === 'ZodError') {
      return res.status(400).json({
        error: 'Validation failed',
        details: {
          formErrors: error.formErrors,
          fieldErrors: error.flatten().fieldErrors
        }
      });
    }

    res.status(500).json({ error: 'Internal server error' });
  }
};

module.exports = exports;