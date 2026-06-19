const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DB_FILE = path.join(__dirname, 'database.json');

// Middleware
app.use(cors());
app.use(express.json());

// Helper function to read database
function readDatabase() {
    try {
        if (!fs.existsSync(DB_FILE)) {
            const initialData = { users: [], bookings: [] };
            fs.writeFileSync(DB_FILE, JSON.stringify(initialData, null, 2), 'utf8');
            return initialData;
        }
        const data = fs.readFileSync(DB_FILE, 'utf8');
        return JSON.parse(data || '{"users":[],"bookings":[]}');
    } catch (error) {
        console.error('Error reading database:', error);
        return { users: [], bookings: [] };
    }
}

// Helper function to write to database
function writeDatabase(data) {
    try {
        fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
        return true;
    } catch (error) {
        console.error('Error writing database:', error);
        return false;
    }
}

// Serve one_page.html at the root route
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'one_page.html'));
});

// ==================== AUTHENTICATION API ====================

// Register
app.post('/api/auth/register', (req, res) => {
    const { name, email, password } = req.body;
    
    if (!name || !email || !password) {
        return res.status(400).json({ success: false, message: 'يرجى ملء جميع الحقول المطلوبة' });
    }

    const db = readDatabase();
    
    // Check if email already exists
    const userExists = db.users.some(u => u.email.toLowerCase() === email.toLowerCase());
    if (userExists) {
        return res.status(400).json({ success: false, message: 'هذا البريد الإلكتروني مسجل بالفعل' });
    }

    const newUser = {
        id: Date.now(),
        name,
        email: email.toLowerCase(),
        password // In a real production app, passwords should be hashed (e.g. using bcrypt).
    };

    db.users.push(newUser);
    
    if (writeDatabase(db)) {
        // Exclude password from response
        const { password: _, ...userWithoutPassword } = newUser;
        res.status(201).json({ success: true, user: userWithoutPassword });
    } else {
        res.status(500).json({ success: false, message: 'حدث خطأ أثناء حفظ البيانات على الخادم' });
    }
});

// Login
app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ success: false, message: 'يرجى إدخال البريد الإلكتروني وكلمة المرور' });
    }

    const db = readDatabase();
    const user = db.users.find(u => u.email.toLowerCase() === email.toLowerCase() && u.password === password);

    if (user) {
        const { password: _, ...userWithoutPassword } = user;
        res.json({ success: true, user: userWithoutPassword });
    } else {
        res.status(400).json({ success: false, message: 'البريد الإلكتروني أو كلمة المرور غير صحيحة' });
    }
});

// ==================== BOOKINGS API ====================

// Get Bookings for a specific user
app.get('/api/bookings', (req, res) => {
    const { userId } = req.query;
    
    if (!userId) {
        return res.status(400).json({ success: false, message: 'معرف المستخدم (userId) مطلوب' });
    }

    const db = readDatabase();
    // Filter bookings for this user
    const userBookings = db.bookings.filter(b => b.userId == userId);
    
    res.json({ success: true, bookings: userBookings });
});

// Create a new booking
app.post('/api/bookings', (req, res) => {
    const {
        userId,
        userName,
        day,
        month,
        year,
        dateString,
        occasionName,
        serviceType,
        address,
        clientPhone,
        notes
    } = req.body;

    if (!userId || !day || month === undefined || !year || !occasionName || !serviceType || !address || !clientPhone) {
        return res.status(400).json({ success: false, message: 'يرجى ملء جميع الحقول المطلوبة للحجز' });
    }

    const db = readDatabase();
    
    const newBooking = {
        id: Date.now(),
        userId: Number(userId),
        userName,
        day: Number(day),
        month: Number(month),
        year: Number(year),
        dateString,
        occasionName,
        serviceType,
        address,
        clientPhone,
        notes: notes || '',
        createdAt: new Date().toLocaleString('ar-EG')
    };

    db.bookings.push(newBooking);

    if (writeDatabase(db)) {
        res.status(201).json({ success: true, booking: newBooking });
    } else {
        res.status(500).json({ success: false, message: 'حدث خطأ أثناء حفظ الحجز على الخادم' });
    }
});

// Delete a booking
app.delete('/api/bookings/:id', (req, res) => {
    const bookingId = Number(req.params.id);
    
    if (isNaN(bookingId)) {
        return res.status(400).json({ success: false, message: 'معرف الحجز غير صالح' });
    }

    const db = readDatabase();
    const bookingIndex = db.bookings.findIndex(b => b.id === bookingId);

    if (bookingIndex === -1) {
        return res.status(404).json({ success: false, message: 'الحجز غير موجود' });
    }

    db.bookings.splice(bookingIndex, 1);

    if (writeDatabase(db)) {
        res.json({ success: true, message: 'تم حذف الحجز بنجاح' });
    } else {
        res.status(500).json({ success: false, message: 'حدث خطأ أثناء حذف الحجز من الخادم' });
    }
});

// Start server
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
