CREATE TRIGGER create_customer AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.create_customer();
CREATE TRIGGER points_signup_referral AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.points_signup_referral();
CREATE TRIGGER assign_owner AFTER INSERT OR UPDATE OF email_confirmed_at ON auth.users FOR EACH ROW EXECUTE FUNCTION public.assign_owner();