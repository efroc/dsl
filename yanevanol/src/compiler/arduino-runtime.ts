// Code C++ injecté tel quel au début de chaque programme généré.
// Il fournit robotInit(), robotMove() et rotate() par-dessus la lib Omni4WD.
export const ARDUINO_RUNTIME = `
#include <fuzzy.h>
#include <PID_Beta6.h>
#include <MotorWheel.h>
#include <Omni4WD.h>
#include <PinChangeInt.h>
#include <PinChangeIntConfig.h>

// --- Matériel ---
irqISR(irq1, isr1);
MotorWheel wheel1(3, 2, 4, 5, &irq1);   // UL
irqISR(irq2, isr2);
MotorWheel wheel2(11, 12, 14, 15, &irq2); // LL
irqISR(irq3, isr3);
MotorWheel wheel3(9, 8, 16, 17, &irq3);   // LR
irqISR(irq4, isr4);
MotorWheel wheel4(10, 7, 18, 19, &irq4);  // UR

Omni4WD Omni(&wheel1, &wheel2, &wheel3, &wheel4);

// --- Paramètres de déplacement ---
#define ROBOT_SPEED_MMPS     200   // vitesse de translation (mm/s)
#define ROBOT_ROT_SPEED_MMPS 150   // vitesse linéaire des roues en rotation
#define ROBOT_RAMP_MS        300   // durée d'accélération / freinage

enum RotationDirection { CLOCKWISE, COUNTER_CLOCKWISE };

void robotInit() {
    TCCR1B = (TCCR1B & 0xf8) | 0x01;   // PWM plus rapide
    TCCR2B = (TCCR2B & 0xf8) | 0x01;
    Omni.PIDEnable(0.31, 0.01, 0, 10);
}

// Lance une action, attend durationMs (avec régulation PID), puis freine.
static void robotRun(int (Omni4WD::*action)(int), unsigned long durationMs, int speed) {
    (Omni.*action)(0);
    Omni.setCarSpeedMMPS(speed, ROBOT_RAMP_MS);
    Omni.delayMS(durationMs);
    Omni.setCarSlow2Stop(ROBOT_RAMP_MS);
}

// distanceMM est en millimètres (déjà converti par le compilateur)
void robotMove(const char* dir, long distanceMM) {
    if (distanceMM <= 0) return;
    unsigned long ms = (unsigned long)distanceMM * 1000UL / ROBOT_SPEED_MMPS;

    if      (!strcmp(dir, "FORWARD"))  robotRun(&Omni4WD::setCarAdvance, ms, ROBOT_SPEED_MMPS);
    else if (!strcmp(dir, "BACKWARD")) robotRun(&Omni4WD::setCarBackoff, ms, ROBOT_SPEED_MMPS);
    else if (!strcmp(dir, "LEFT"))     robotRun(&Omni4WD::setCarLeft,    ms, ROBOT_SPEED_MMPS);
    else if (!strcmp(dir, "RIGHT"))    robotRun(&Omni4WD::setCarRight,   ms, ROBOT_SPEED_MMPS);
}

// angleDeg en degrés
void rotate(RotationDirection dir, long angleDeg) {
    if (angleDeg <= 0) return;
    // rayon de rotation, même formule que Omni4WD::setCarRotateLeft
    float radius   = Omni.getWheelspan() / 1.41421356f;
    float angleRad = angleDeg * PI / 180.0f;
    unsigned long ms = (unsigned long)(angleRad * radius / ROBOT_ROT_SPEED_MMPS * 1000.0f);

    if (dir == COUNTER_CLOCKWISE) robotRun(&Omni4WD::setCarRotateLeft,  ms, ROBOT_ROT_SPEED_MMPS);
    else                          robotRun(&Omni4WD::setCarRotateRight, ms, ROBOT_ROT_SPEED_MMPS);
}
`;