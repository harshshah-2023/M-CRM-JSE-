/** Realistic (invented) pastes in the layouts of common sources, with what should be found. */
export interface Sample {
  name: string
  text: string
  want: { company_name?: string; job_role?: string; location?: string; jd?: string; contacts?: Partial<Record<'name' | 'email' | 'phone' | 'designation' | 'linkedin', string>>[] }
}
export const SAMPLES: Sample[] = [
  {
    name: 'LinkedIn job page, 2025 layout',
    text: `Skip to main content
Zentrix Labs
Share
Show more options
Python Backend Developer
Bengaluru, Karnataka, India · Reposted 3 days ago · Over 100 people clicked apply
Promoted by hirer · Actively reviewing applicants

Hybrid
Full-time
Apply
Save
Meet the hiring team
Ritika Malhotra
 3rd
Senior Talent Acquisition Specialist
Job poster
Message
About the job
We are looking for engineers who love APIs.

Responsibilities:
Build services with FastAPI
Location: Bengaluru office

Set alert for similar jobs
About the company`,
    want: { company_name: 'Zentrix Labs', job_role: 'Python Backend Developer', location: 'Bengaluru, Karnataka, India', jd: 'FastAPI', contacts: [{ name: 'Ritika Malhotra', designation: 'Senior Talent Acquisition Specialist' }] },
  },
  {
    name: 'LinkedIn search result card',
    text: `Data Engineer
Data Engineer with verification
Northwind Analytics
Pune, Maharashtra, India (Hybrid)
Viewed
Promoted
Easy Apply`,
    want: { company_name: 'Northwind Analytics', job_role: 'Data Engineer', location: 'Pune, Maharashtra, India (Hybrid)' },
  },
  {
    name: 'LinkedIn company line with dots',
    text: `Full Stack Engineer
Orbital Systems · Hyderabad, Telangana, India (On-site)
Apply
About the job
Own features end to end.`,
    want: { company_name: 'Orbital Systems', job_role: 'Full Stack Engineer', location: 'Hyderabad, Telangana, India (On-site)', jd: 'Own features' },
  },
  {
    name: 'Naukri job page',
    text: `Senior Python Developer
Tekvista Solutions
3.9
(212 Reviews)
4 - 8 years
12-20 Lacs P.A.
Hybrid - Pune, Mumbai (All Areas)
Posted: 2 days ago
Openings: 3
Applicants: 100+
Register to apply
Login to apply
Job description
Strong Django skills needed.
Role: Back End Developer
Industry Type: IT Services & Consulting
Department: Engineering - Software & QA
Employment Type: Full Time, Permanent
Key Skills
Python Django
About company
Tekvista builds software.
Company Info
Address: 5th floor, Tower B, Pune`,
    want: { company_name: 'Tekvista Solutions', job_role: 'Senior Python Developer', location: 'Pune, Mumbai', jd: 'Django skills' },
  },
  {
    name: 'Naukri page without reviews',
    text: `QA Automation Engineer
Brightpath Software Pvt Ltd
2 - 5 years
Not Disclosed
Chennai
Posted: Just now
Applicants: 12
Job description
Selenium and Python.`,
    want: { company_name: 'Brightpath Software Pvt Ltd', job_role: 'QA Automation Engineer', location: 'Chennai', jd: 'Selenium' },
  },
  {
    name: 'Indeed',
    text: `React Developer
- job post
Cobalt Digital
4.1 out of 5 stars
Ahmedabad, Gujarat
₹6,00,000 - ₹9,00,000 a year
Full-time
Apply now
Full job description
Build React interfaces.`,
    want: { company_name: 'Cobalt Digital', job_role: 'React Developer', location: 'Ahmedabad, Gujarat', jd: 'React interfaces' },
  },
  {
    name: 'recruiter email with JD fields',
    text: `Dear Candidate,

We found your profile on Naukri suitable for one of our openings with Silverline Technologies.

Job Title: Python Developer (Django)
Experience Required: 3-5 yrs
Work Location: Mumbai - Andheri East
Notice Period: Immediate to 30 days
Mode of Interview: Virtual

Interested candidates can reply with updated resume.

Thanks and Regards
Sneha Kulkarni | HR Executive
Silverline Technologies Pvt. Ltd.
Mob: +91-9876501234
Email id - sneha.k@silverlinetech.com
www.silverlinetech.com`,
    want: { company_name: 'Silverline Technologies', job_role: 'Python Developer (Django)', location: 'Mumbai - Andheri East', contacts: [{ name: 'Sneha Kulkarni', designation: 'HR Executive', email: 'sneha.k@silverlinetech.com', phone: '+91-9876501234' }] },
  },
  {
    name: 'WhatsApp or Telegram hiring post',
    text: `🚀 *We're Hiring!* 🚀

*Quantumleaf* is looking for *DevOps Engineer*
📍 Location : Gurgaon (WFO)
💼 Exp : 2-4 Years
💰 CTC : upto 14 LPA
📩 Send CV to careers@quantumleaf.io
📞 99887 76655 (Arjun)`,
    want: { company_name: 'Quantumleaf', job_role: 'DevOps Engineer', location: 'Gurgaon (WFO)', contacts: [{ email: 'careers@quantumleaf.io', phone: '99887 76655' }] },
  },
  {
    name: 'LinkedIn hiring post',
    text: `Rahul Verma
 • 2nd
Talent Acquisition Lead at Finlytics | Hiring Tech Talent
1d •

We are #hiring for the below roles at Finlytics!

Role - Backend Engineer (Node.js)
Experience - 4+ years
Location - Remote

Interested? DM me or drop your resume at rahul.verma@finlytics.com

#jobs #nodejs`,
    want: { company_name: 'Finlytics', job_role: 'Backend Engineer (Node.js)', location: 'Remote', contacts: [{ name: 'Rahul Verma', email: 'rahul.verma@finlytics.com', designation: 'Talent Acquisition Lead' }] },
  },
  {
    name: 'LinkedIn direct message',
    text: `Hi there,

This is Meera from Bluepeak Consulting. We are hiring a Machine Learning Engineer for our client in Bangalore.
If you are interested please share your resume on meera@bluepeak.co.in or call me on 9123456780.

Thanks,
Meera Nair`,
    want: { company_name: 'Bluepeak Consulting', job_role: 'Machine Learning Engineer', location: 'Bangalore', contacts: [{ name: 'Meera Nair', email: 'meera@bluepeak.co.in', phone: '9123456780' }] },
  },
  {
    name: 'table-style paste (tabs)',
    text: `Company Name\tHelix Software
Designation\tJava Developer
Job Location\tNoida
Contact Person\tAmit Jain
Contact No\t9811122233
Email ID\tamit@helix.com`,
    want: { company_name: 'Helix Software', job_role: 'Java Developer', location: 'Noida', contacts: [{ name: 'Amit Jain', phone: '9811122233', email: 'amit@helix.com' }] },
  },
  {
    name: 'personal notepad jotting',
    text: `Vertex Infotech
python developer
https://www.naukri.com/job-listings-python-developer-vertex-77
HR - Pooja 9000011111
pooja.s@vertexinfo.com
mumbai
salary 10-12 lpa`,
    want: { company_name: 'Vertex Infotech', job_role: 'python developer', location: 'Mumbai', contacts: [{ name: 'Pooja', phone: '9000011111', email: 'pooja.s@vertexinfo.com' }] },
  },
  {
    name: 'career page',
    text: `Careers at Lumen Robotics
Senior Embedded Software Engineer
Department: Engineering
Location: Coimbatore, India
Type: Full time

About Lumen Robotics
We make robots.

What you'll do
Write firmware.

https://careers.lumenrobotics.com/jobs/8841`,
    want: { company_name: 'Lumen Robotics', job_role: 'Senior Embedded Software Engineer', location: 'Coimbatore, India', jd: 'Write firmware' },
  },
]

/** Names of the expectations a result misses. */
export function misses({ want }: Sample, got: any): string[] {
  const out: string[] = []
  for (const f of ['company_name', 'job_role', 'location'] as const) {
    if (want[f] !== undefined && got[f] !== want[f]) out.push(`${f}: got "${got[f]}", want "${want[f]}"`)
  }
  if (want.jd && !got.job_description.includes(want.jd)) out.push(`jd: got "${got.job_description.slice(0, 60)}"`)
  if (want.contacts && got.contacts.length !== want.contacts.length) out.push(`contacts: got ${JSON.stringify(got.contacts)}`)
  else want.contacts?.forEach((c, i) => {
    for (const [k, v] of Object.entries(c)) if (got.contacts[i][k] !== v) out.push(`contact ${k}: got "${got.contacts[i][k]}", want "${v}"`)
  })
  return out
}
