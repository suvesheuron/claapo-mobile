# OTP Testing Guide (Development Mode)

## 🔑 How to Get OTP in Development

### **Backend Terminal (Where OTP Appears)**

When you register a new account, the OTP is logged in the **backend terminal** (not mobile terminal):

```bash
cd D:\my_Codes\euron\claapo-vercel\crewcall-backend
npm run start:dev
```

**Look for this log message:**
```
[DEV] OTP for +919876543210: 123456 (expires in 10 min)
```

---

## 📱 Registration Flow

### **Step 1: Register on Mobile App**
1. Open mobile app
2. Click "Register"
3. Select role (Individual/Company/Vendor)
4. Fill registration form
5. Click "Submit"

### **Step 2: Get OTP from Backend Terminal**
1. Switch to backend terminal window
2. Look for the OTP log message
3. Note the 6-digit OTP code

### **Step 3: Verify OTP on Mobile**
1. Switch back to mobile app
2. Enter the 6-digit OTP
3. Click "Verify"
4. Account is now verified! ✅

---

## 🔍 Example Backend Log

```
POST /v1/auth/register/individual 201 45ms
[DEV] OTP for +919876543210: 583921 (expires in 10 min)
```

**OTP: 583921**

---

## ⚠️ Important Notes

1. **OTP expires in 10 minutes**
2. **OTP is only shown in development mode**
3. **In production, OTP is sent via SMS**
4. **Each registration generates a new OTP**

---

## 🛠️ Troubleshooting

### "OTP not showing in backend terminal"
- Make sure backend is running in development mode
- Check backend terminal for `[DEV] OTP` message
- Verify backend `NODE_ENV=development`

### "Invalid OTP" error
- Ensure you're entering the latest OTP
- OTPs expire after 10 minutes
- Each registration generates a new OTP

### "Phone already registered" error
- Use a different phone number
- Or login with existing credentials

---

## 📝 Test Phone Numbers

You can use any 10-digit number for testing:
- `9876543210`
- `9123456789`
- `8765432109`

Format: `+91XXXXXXXXXX` (Indian format)

---

## 🚀 Quick Start Commands

**Backend:**
```bash
cd D:\my_Codes\euron\claapo-vercel\crewcall-backend
npm run start:dev
```

**Mobile:**
```bash
cd D:\my_Codes\euron\claapo-vercel\claapo-mobile
npm start
```

**Open two terminal windows** - one for backend, one for mobile!
