# COVAX Vaccination Portal

A premium, high-performance vaccination management system built with Next.js and Firebase.

## Features
- **3 Dynamic Dashboards:** Custom tailored experiences for Users, Vaccinators, and Administrators.
- **QR-Based Check-in:** Ultra-fast patient lookup using unique VaxID QR codes.
- **Glassmorphic Design:** Modern, premium aesthetic with smooth Framer Motion animations.
- **Smart Logic:** Automatic 90-day (3 month) interval calculation across 3 doses and 4 vaccine brands.
- **Responsive:** Mobile-first architecture optimized for frontline workers on tablets and phones.

## Role Credentials (Demo)

| Role | Identifier | Password |
| :--- | :--- | :--- |
| **Admin** | admin@covax.com | admin123 |
| **Giver (Vaccinator)** | VX-101 | VX-101 |
| **User** | john@example.com | john123 |

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Set up environment variables:**
   Create a `.env.local` file with your Firebase credentials (see `src/lib/firebase.ts` for expected keys).

3. **Run the development server:**
   ```bash
   npm run dev
   ```

4. **Open the portal:**
   Navigate to [http://localhost:3000](http://localhost:3000)

## Tech Stack
- **Framework:** Next.js (App Router)
- **Language:** TypeScript
- **Styling:** Modern CSS (Vanilla)
- **Backend:** Firebase (Auth, Firestore)
- **Icons:** Lucide React
- **Animations:** Framer Motion
- **QR Engine:** react-qr-code / html5-qrcode
