/**
 * COVAX Notification Simulation Utility
 * This simulates sending real SMS and Email notifications.
 * In a production environment, this would integrate with Twilio or SendGrid.
 */

export interface NotificationPayload {
  toEmail: string;
  toMobile: string;
  patientName: string;
  vaccine: string;
  dose: number;
  nextDueDate: string;
}

export const simulateNotifications = async (payload: NotificationPayload) => {
  console.log("%c [COVAX NOTIFICATION ENGINE] ", "background: #2563eb; color: #fff; font-weight: bold;");
  console.log(`Simulation initiated for Patient: ${payload.patientName}`);
  
  // 1. Simulate SMS
  const smsMessage = `COVAX Status Update: Hello ${payload.patientName}, you have successfully received Dose ${payload.dose} of ${payload.vaccine}. Your next due date is ${payload.nextDueDate}. Thank you for staying protected!`;
  
  console.log(`[SMS SENT TO ${payload.toMobile}]: ${smsMessage}`);

  // 2. Simulate Email
  const emailContent = {
    subject: `Vaccination Success - ${payload.vaccine} Dose ${payload.dose}`,
    body: `
      Dear ${payload.patientName},
      
      This is a confirmation that you have been successfully vaccinated at a COVAX authorized center.
      
      Details:
      - Vaccine: ${payload.vaccine}
      - Dose: ${payload.dose}
      - Record ID: USR-${Math.floor(Math.random() * 9000) + 1000}
      - Next Dose Due: ${payload.nextDueDate}
      
      Please show your QR profile in the COVAX app for your next visit.
      
      Stay Safe,
      The COVAX Team
    `
  };

  console.log(`[EMAIL SENT TO ${payload.toEmail}]:`);
  console.log(emailContent.body);

  // Simulate network delay
  await new Promise(resolve => setTimeout(resolve, 2000));
  
  return { success: true, timestamp: new Date().toISOString() };
};
