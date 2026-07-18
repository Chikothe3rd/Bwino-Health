# Bwino-Health User Manual

Welcome to Bwino-Health! This guide is written for patients, doctors, and system administrators to help you navigate and use the platform's core health management features.

---

## 🟢 For Patients

### 1. Navigating Your Dashboard
When you log in, your home dashboard displays a clean welcome message, your unique **Health ID**, and quick status statistics.
- **Quick Action Cards**: Tap any of these cards to perform a primary task:
  - **Talk to Expert AI**: Get instant answers to general medical questions.
  - **Log All Vitals**: Record blood pressure, blood sugar, temperature, heart rate, and BMI.
  - **Talk to Doctor**: Browse medical specialists, view their hours, and schedule consultations.
  - **Health Vault**: View and manage your secure medical records.
- **Vitals Overview & Trends**: View visual charts of your logged health metrics to track changes over time.

### 2. How to Book an Appointment
1. From the dashboard, click the **Talk to Doctor** action card (or select **Schedule Visit**).
2. Browse through the available list of healthcare professionals. You can filter them by search queries or specific medical specializations.
3. Click **Schedule Call** on your chosen doctor's card.
4. A calendar window will open:
   - **Date-Grouped Timetable Grid**: Select one of the pre-defined times listed under the specific days.
   - **Custom Date & Time**: Alternatively, type in a custom date/time in the picker if none of the pre-set times match your schedule.
5. *(Optional)* Briefly describe your symptoms in the notes box.
6. Click **Confirm Appointment**. The slot is saved, and both you and your doctor will see this appointment in real-time.

### 3. Joining a Consultation Video Call
- When it is time for your scheduled visit, click **Join Call** next to the doctor's name on your dashboard.
- If you have a poor internet connection, toggle the **Data Saver (Audio Only)** checkbox on the doctors page to disable video streams and conserve data packages.

### 4. Setting Medicine Refill Reminders
- Go to your dashboard and look at the **Latest Prescription** card.
- Click **View All History** or open the drawer menu.
- Find your active prescription and click the ⏰ **Remind** button next to any medication.
- Input your refill interval (number of days) and click **Set Reminder** to receive system alerts.

---

## 🩺 For Healthcare Professionals

### 1. Doctor Hub & Telemedicine
- Your dashboard displays upcoming scheduled appointments, active remote monitoring assignments, and available stock alerts.
- **Answering Live Calls**: If a patient requests an immediate consultation, a ringing window will pop up. Click **Accept** to join the WebRTC video consulting room immediately, or click **Decline**.

### 2. Creating Availability Slots
- Go to the **Scheduling** sub-tab on your dashboard.
- Select a start date/time and end date/time, then click **Add Slot**. These slots are published instantly for patients to book.
- To remove an unbooked slot, click the 🗑️ **Delete** trash icon.

### 3. Patient Care & Follow-ups
- **Medical Notes**: Click **Add Note** under any assigned patient to record notes. You can also click **AI Draft** to auto-generate a summary draft based on recent telemetry.
- **Prescriptions**: Click **Issue Prescription**, add the medication details, dosage rules, duration, and optionally select a pharmacy to dispatch it.

---

## ⚙️ For System Administrators

### 1. Admin Portal Layout
The new clean, minimalist white theme is designed for professional platform monitoring.
- **KPI Indicators**: Click any metric card (Total Users, Total Consultations) on your dashboard to navigate directly to their detailed management menus.
- **Audit Logs**: Review chronological records of platform activities, user registrations, role alterations, and diagnostic exports.

### 2. Managing Users (Create, Verify & Delete)
- Navigate to **User Management** in the sidebar.
- **Create Account**: Click **Create User**, select the role (Patient, Doctor, Pharmacy, Admin), fill in their credentials/details, and submit.
- **Credential Verification**: For doctors and pharmacies, view their profile and click **Verify Credentials** to check their licenses. Verified profiles display a blue checkmark.
- **Delete Account**: Click the 🗑️ **Trash** icon next to a user. A safety warning listing the user details will prompt you to confirm deletion.

### 3. Checking Booked Appointments
- Select **Appointments** from the navigation sidebar.
- Filter bookings by patient name, doctor name, status (Scheduled, Confirmed, Completed, Cancelled), or search queries.
- Click **View** next to any appointment to inspect symptoms, schedule details, and related consultation notes.

### 4. Admin Password Reset
If you forget your administrator password:
1. Go to the Admin Portal Login screen.
2. Click **Reset Admin Password?** under the sign-in input boxes.
3. Input your administrator email address, type in a new secure password, and confirm it.
4. Click **Reset Password**. Your password is updated instantly, and you can now log in using your new credentials.

### 5. Switching Themes (Light & Dark Toggle)
- Look at the top header bar of the Admin Portal.
- Click the **Sun / Moon** icon button to switch between the crisp default Light Theme and the Midnight Dark Theme.
- Your preference will be saved automatically, ensuring it remains active the next time you log in.
