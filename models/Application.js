const mongoose = require('mongoose');

const applicationSchema = new mongoose.Schema({
  job: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Job',
    required: true
  },
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    required: true
  },
  applicantName: {
    type: String,
    required: true
  },
  applicantEmail: {
    type: String,
    required: true
  },
  applicantPhone: String,
  applicantCourse: String,
  applicantYear: String,
  applicantBranch: String,
  formResponses: [{
    fieldLabel: String,
    fieldType: String,
    response: mongoose.Schema.Types.Mixed
  }],
  status: {
    type: String,
    enum: ['pending', 'shortlisted', 'rejected', 'selected', 'interviewed'],
    default: 'pending'
  },
  adminNotes: String,
  interviewDate: Date,
  interviewRound: String,
  feedback: String,
  appliedAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Application', applicationSchema);