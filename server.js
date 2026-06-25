require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const Enquiry = require('./models/Enquiry');
const path = require('path');

const app = express();

app.use(cors());
app.use(express.json());

// Serve React build in production
app.use(express.static(path.join(__dirname, '../build')));

const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/boldaulteres';

// Database connection
mongoose.connect(MONGODB_URI, { family: 4 })
  .then(() => console.log('Connected to MongoDB'))
  .catch((err) => console.error('MongoDB connection error:', err));

// API Endpoint to handle enquiries
app.post('/api/enquire', async (req, res) => {
  try {
    const { name, email, phone, message, consent } = req.body;

    // Required fields check
    if (!name || !phone || consent === undefined) {
      return res.status(400).json({ error: 'Name, phone, and consent are required.' });
    }

    // Name validation: min 2 letters, allow spaces and dots
    const nameRegex = /^[A-Za-z\s.]{2,}$/;
    if (!nameRegex.test(name)) {
      return res.status(400).json({ error: 'Name must be at least 2 characters long and contain only letters or dots.' });
    }

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (email && !emailRegex.test(email)) {
      return res.status(400).json({ error: 'Invalid email format.' });
    }

    // Phone validation: 7-15 digits starting with optional +, no letters
    const phoneRegex = /^\+?\d{7,15}$/;
    if (!phoneRegex.test(phone)) {
      return res.status(400).json({ error: 'Phone must contain between 7 and 15 digits (including country code). No letters allowed.' });
    }

    // Consent validation
    if (consent !== true) {
      return res.status(400).json({ error: 'Consent must be checked.' });
    }

    const newEnquiry = new Enquiry({
      name,
      email,
      phone,
      message,
      consent
    });

    const savedEnquiry = await newEnquiry.save();
    console.log('New Enquiry saved:', savedEnquiry);

    res.status(201).json({ message: 'Enquiry submitted successfully', data: savedEnquiry });
  } catch (error) {
    console.error('Error saving enquiry:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// API Endpoint to get all enquiries
app.get('/api/enquire', async (req, res) => {
  try {
    const enquiries = await Enquiry.find().sort({ createdAt: -1 });
    res.status(200).json({ data: enquiries });
  } catch (error) {
    console.error('Error fetching enquiries:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// API Endpoint to download enquiries as CSV
app.get('/api/enquire/download', async (req, res) => {
  try {
    const enquiries = await Enquiry.find().sort({ createdAt: -1 });

    // CSV Header
    const headers = ['Name', 'Email', 'Phone', 'Message', 'Consent', 'Date'];

    // Convert JSON to CSV records
    const csvRows = enquiries.map(r => {
      return [
        `"${(r.name || '').replace(/"/g, '""')}"`,
        `"${(r.email || '').replace(/"/g, '""')}"`,
        `"${(r.phone || '').replace(/"/g, '""')}"`,
        `"${(r.message || '').replace(/"/g, '""')}"`,
        r.consent ? 'Yes' : 'No',
        `"${new Date(r.createdAt).toLocaleString()}"`
      ].join(',');
    });

    const csvString = [headers.join(','), ...csvRows].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=enquiries.csv');
    res.status(200).send(csvString);
  } catch (error) {
    console.error('Error downloading enquiries:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// API Endpoint to delete a specific enquiry by ID
app.delete('/api/enquire/:id', async (req, res) => {
  try {
    const deletedEnquiry = await Enquiry.findByIdAndDelete(req.params.id);
    if (!deletedEnquiry) {
      return res.status(404).json({ error: 'Enquiry not found' });
    }
    res.status(200).json({ message: 'Enquiry deleted successfully', data: deletedEnquiry });
  } catch (error) {
    console.error('Error deleting enquiry:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// API Endpoint to delete all enquiries
app.delete('/api/enquire', async (req, res) => {
  try {
    const result = await Enquiry.deleteMany({});
    res.status(200).json({ message: 'All enquiries deleted successfully', count: result.deletedCount });
  } catch (error) {
    console.error('Error deleting all enquiries:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Serve React app for all non-API routes
app.use((req, res) => {
  res.sendFile(path.join(__dirname, '../build', 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Backend server running on port ${PORT}`);
});
