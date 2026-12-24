import type { Sample } from './samples.ts'
/** Written after the rules, to check they generalise. */
export const MORE: Sample[] = [
  { name: 'LinkedIn: SDE II', text: `Razorleaf
Share
Show more options
SDE II - Backend
Gurugram, Haryana, India · 5 hours ago · 47 applicants
Responses managed off LinkedIn
₹25L/yr - ₹40L/yr
On-site
Full-time
Apply
About the job
Razorleaf is a fintech. You will work with Kafka, Go and AWS.
Requirements
3+ years at a product company`,
    want: { company_name: 'Razorleaf', job_role: 'SDE II - Backend', location: 'Gurugram, Haryana, India', jd: 'Kafka', contacts: [] } },
  { name: 'LinkedIn: unusual title', text: `Head of Growth
Mintwave
Mumbai, Maharashtra, India (Remote)
Apply
Save
About the job
Lead our growth team in Delhi and Mumbai.`,
    want: { company_name: 'Mintwave', job_role: 'Head of Growth', location: 'Mumbai, Maharashtra, India (Remote)', jd: 'growth team' } },
  { name: 'Naukri: role with stack', text: `Python Developer - Django/Flask
Hexaware Digital
4.0
(5421 Reviews)
5 - 10 years
Not Disclosed
Hyderabad, Chennai, Bengaluru
Send me jobs like this
Posted: 1 week ago
Openings: 10
Job highlights
Django experience
Job description
Mandatory: REST APIs.
Interested candidates share CV to ravi.t@hexadigital.com`,
    want: { company_name: 'Hexaware Digital', job_role: 'Python Developer - Django/Flask', location: 'Hyderabad, Chennai, Bengaluru', jd: 'REST APIs', contacts: [{ email: 'ravi.t@hexadigital.com' }] } },
  { name: 'consultancy email', text: `Hello Candidate,

Greetings of the day!

I am Kavya from TalentHive Consulting. We have an urgent requirement for Data Scientist with our client Orion Bank.

Position: Data Scientist
Company: Orion Bank
Location: Navi Mumbai
Budget: 20 LPA

Please share below details:
Total Exp:
Current CTC:

Warm Regards,
Kavya R
Senior Recruiter
M: 98450 11223 | E: kavya@talenthive.com`,
    want: { company_name: 'Orion Bank', job_role: 'Data Scientist', location: 'Navi Mumbai', contacts: [{ name: 'Kavya R', designation: 'Senior Recruiter', phone: '98450 11223', email: 'kavya@talenthive.com' }] } },
  { name: 'interview invite', text: `Dear Applicant,

Your interview for the role of Frontend Developer at Pixelcraft Studios is scheduled on Monday at 11 AM.
Venue: 3rd Floor, Hinjewadi, Pune

Regards,
Team HR
hr@pixelcraft.in`,
    want: { company_name: 'Pixelcraft Studios', job_role: 'Frontend Developer', location: 'Pune', contacts: [{ email: 'hr@pixelcraft.in' }] } },
  { name: 'short referral post', text: `Nimbus Cloud is hiring Site Reliability Engineer!
Location: Bangalore/Hyderabad
Exp: 3-6 yrs
Refer: https://careers.nimbus.example/jobs/22
DM for referral`,
    want: { company_name: 'Nimbus Cloud', job_role: 'Site Reliability Engineer', location: 'Bangalore/Hyderabad' } },
  { name: 'several contacts', text: `Company - Delta Infra
Role - Project Manager
HR: Suresh Rao, suresh@delta.in, 9000000001
Hiring Manager: Anita Das (anita@delta.in)
Team Member: Farhan
https://linkedin.com/in/farhan-k`,
    want: { company_name: 'Delta Infra', job_role: 'Project Manager', contacts: [{ name: 'Suresh Rao', email: 'suresh@delta.in', phone: '9000000001' }, { name: 'Anita Das', email: 'anita@delta.in' }, { name: 'Farhan', linkedin: 'https://linkedin.com/in/farhan-k' }] } },
  { name: 'casual message', text: `hey bro, there is an opening at Zylker for java developer in noida. mail to rohit@zylker.com`,
    want: { company_name: 'Zylker', job_role: 'java developer', location: 'Noida', contacts: [{ email: 'rohit@zylker.com' }] } },
  { name: 'Wellfound style', text: `Founding Engineer
Loopstack
Actively Hiring
AI tools for support teams
Remote • India
₹30L – ₹50L • 0.5% – 1.0%
About the job
Build the core product.`,
    want: { company_name: 'Loopstack', job_role: 'Founding Engineer', jd: 'core product' } },
  { name: 'personal notes only', text: `Spoke to the manager today, need to send documents by Friday and prepare SQL questions.`,
    want: { company_name: '', job_role: '', location: '', contacts: [] } },
  {"name":"LinkedIn card, unfamiliar title","text":"Customer Success Partner\nCustomer Success Partner with verification\nTidewave\nBengaluru East, Karnataka, India (On-site)\n₹8L/yr\n1 week ago","want":{"company_name":"Tidewave","job_role":"Customer Success Partner","location":"Bengaluru East, Karnataka, India (On-site)"}},
  {"name":"application reply","text":"Dear Candidate,\nThank you for applying to Marlin Systems. We'd like to schedule a call for the Business Analyst position.\nBest,\nTanya Bose\nTalent Partner, Marlin Systems\ntanya.bose@marlinsys.com","want":{"company_name":"Marlin Systems","job_role":"Business Analyst","contacts":[{"name":"Tanya Bose","email":"tanya.bose@marlinsys.com"}]}},
  {"name":"short labels","text":"Urgent Opening!!\nPosition : Oracle DBA\nExp : 5+ yrs\nLoc : Kolkata\nCompany : Greyfin Ltd\nInterested pls share cv @ jobs@greyfin.com / 8001112223","want":{"company_name":"Greyfin Ltd","job_role":"Oracle DBA","location":"Kolkata","contacts":[{"email":"jobs@greyfin.com","phone":"8001112223"}]}},
  {"name":"one-line message","text":"Hi, I'm Dev Patel from Corewell. Are you open to a Salesforce Developer role, remote? dev.patel@corewell.io","want":{"company_name":"Corewell","job_role":"Salesforce Developer","location":"Remote","contacts":[{"name":"Dev Patel","email":"dev.patel@corewell.io"}]}},
]
