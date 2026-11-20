export function refreshDemo(data) {
  const now = Date.now();
  const reminders = data.reminders || [];
  return {
    ...data,
    alerts: data.prescriptions.flatMap((rx) => {
      const start = Date.parse(rx.startDate);
      const interval = Number(rx.frequencyHours) * 3600000;
      if (
        !interval ||
        start > now ||
        (rx.endDate && Date.parse(rx.endDate) < now)
      )
        return [];
      const scheduledAt = new Date(
        start + Math.floor((now - start) / interval) * interval,
      ).toISOString();
      if (
        data.records.some(
          (record) =>
            record.prescriptionId === rx.id &&
            record.scheduledAt === scheduledAt,
        )
      )
        return [];
      return [
        {
          prescriptionId: rx.id,
          patientId: rx.patientId,
          patientName:
            data.patients.find((item) => item.id === rx.patientId)?.name ||
            "Paciente",
          medicationName:
            data.medications.find((item) => item.id === rx.medicationId)
              ?.name || "Medicamento",
          dose: rx.dose,
          scheduledAt,
          lastReminderAt:
            reminders
              .filter(
                (record) =>
                  record.prescriptionId === rx.id &&
                  record.scheduledAt === scheduledAt,
              )
              .sort((a, b) => Date.parse(b.sentAt) - Date.parse(a.sentAt))[0]
              ?.sentAt || null,
          reminderCount: reminders.filter(
            (record) =>
              record.prescriptionId === rx.id &&
              record.scheduledAt === scheduledAt,
          ).length,
        },
      ];
    }),
  };
}

export function createDemo() {
  const now = Date.now();
  const patients = [
    { id: "patient-01", name: "Elena Martínez", contact: "elena@example.com" },
    { id: "patient-02", name: "Carlos Mendoza", contact: "carlos@example.com" },
    { id: "patient-03", name: "Lucía Ramírez", contact: "lucia@example.com" },
    {
      id: "patient-04",
      name: "Roberto García",
      contact: "roberto@example.com",
    },
  ];
  const medications = [
    {
      id: "med-01",
      name: "Medicamento de ejemplo A",
      dose: "500",
      unit: "mg",
      stock: 120,
    },
    {
      id: "med-02",
      name: "Medicamento de ejemplo B",
      dose: "20",
      unit: "mg",
      stock: 8,
    },
    {
      id: "med-03",
      name: "Medicamento de ejemplo C",
      dose: "100",
      unit: "mg",
      stock: 64,
    },
    {
      id: "med-04",
      name: "Medicamento de ejemplo D",
      dose: "10",
      unit: "mg",
      stock: 32,
    },
  ];
  const prescriptions = patients.map((person, index) => ({
    id: `rx-${index}`,
    patientId: person.id,
    medicationId: medications[index].id,
    dose: "Dosis de ejemplo",
    frequencyHours: 24,
    startDate: new Date(now - 7 * 86400000 - index * 3600000).toISOString(),
  }));
  const records = Array.from({ length: 7 }, (_, day) =>
    prescriptions.slice(0, day === 6 ? 1 : 4).map((rx, index) => {
      const time = new Date(
        now - (6 - day) * 86400000 - index * 3600000,
      ).toISOString();
      return {
        id: `record-${day}-${index}`,
        prescriptionId: rx.id,
        scheduledAt: time,
        registeredAt: time,
        status: (day + index) % 6 === 0 ? "ignored" : "taken",
      };
    }),
  ).flat();
  const alerts = prescriptions
    .slice(1)
    .map((rx, index) => ({
      prescriptionId: rx.id,
      patientId: rx.patientId,
      patientName: patients[index + 1].name,
      medicationName: medications[index + 1].name,
      dose: rx.dose,
      scheduledAt: new Date(now - (index + 1) * 3600000).toISOString(),
    }));
  return { patients, medications, prescriptions, records, reminders: [], alerts };
}
