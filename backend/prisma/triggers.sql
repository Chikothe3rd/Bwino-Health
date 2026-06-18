-- PostgreSQL Trigger Logic for Bwino Health

-- 1. Trigger for Successful Payments
CREATE OR REPLACE FUNCTION handle_payment_success()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'SUCCESSFUL' AND OLD.status != 'SUCCESSFUL' THEN
        -- If it's a Consultation Payment
        IF NEW.type = 'CONSULTATION' AND NEW.consultationId IS NOT NULL THEN
            UPDATE "Consultation"
            SET status = 'ACTIVE'
            WHERE id = NEW.consultationId;
        END IF;

        -- If it's a Subscription Payment
        IF NEW.type = 'SUBSCRIPTION' AND NEW.subscriptionId IS NOT NULL THEN
            UPDATE "Subscription"
            SET status = 'ACTIVE',
                startDate = NOW(),
                endDate = NOW() + INTERVAL '30 days'
            WHERE id = NEW.subscriptionId;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER on_payment_success
AFTER UPDATE ON "Payment"
FOR EACH ROW
EXECUTE FUNCTION handle_payment_success();


-- 2. Trigger for Review Updates (Rating Recalculation)
CREATE OR REPLACE FUNCTION update_doctor_rating()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE "DoctorProfile"
    SET rating = (SELECT AVG(rating) FROM "Review" WHERE doctorId = NEW.doctorId),
        reviewCount = (SELECT COUNT(*) FROM "Review" WHERE doctorId = NEW.doctorId)
    WHERE id = NEW.doctorId;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER on_review_submitted
AFTER INSERT ON "Review"
FOR EACH ROW
EXECUTE FUNCTION update_doctor_rating();


-- 3. Logic for Daily Subscription Expiry (Cron Job)
-- This would typically be run as a scheduled task (e.g., pg_cron or NestJS Schedule)
-- UPDATE "Subscription"
-- SET status = 'EXPIRED'
-- WHERE endDate < NOW() AND status = 'ACTIVE';
