import type { TemplateFields } from '../shared/types.ts'

export const DEFAULT_TEMPLATES: TemplateFields[] = [
  {
    name: 'Job Application Email',
    subject: 'Application for {{job_role}} at {{company_name}}',
    body: `Hi {{recruiter_name}},

I came across the {{job_role}} opening at {{company_name}} and would like to apply. My resume is attached.

I'd be glad to share more about my experience and how it fits the role. Please let me know if you need anything else from my side.

Regards,`,
  },
  {
    name: 'Recruiter Follow-up',
    subject: 'Following up: {{job_role}} at {{company_name}}',
    body: `Hi {{recruiter_name}},

I'm following up on my application for the {{job_role}} position at {{company_name}}. I remain interested and would appreciate any update on the next steps.

Regards,`,
  },
  {
    name: 'Interview Thank You',
    subject: 'Thank you: {{job_role}} interview',
    body: `Hi {{recruiter_name}},

Thank you for taking the time to speak with me about the {{job_role}} role at {{company_name}}. I enjoyed the conversation and I'm keen to take this forward.

Please let me know if there is anything further you need from me.

Regards,`,
  },
  {
    name: 'Interview Availability',
    subject: 'Availability for {{job_role}} interview',
    body: `Hi {{recruiter_name}},

Thank you for considering me for the {{job_role}} role at {{company_name}}. I'm available at the following times:

- 
- 
- 

If none of these work, I'm happy to adjust.

Regards,`,
  },
  {
    name: 'Referral Request',
    subject: 'Referral for {{job_role}} at {{company_name}}',
    body: `Hi {{recruiter_name}},

I hope you're doing well. I noticed that {{company_name}} is hiring for a {{job_role}}, and I believe my background is a good match. Would you be comfortable referring me?

I can send my resume and a short summary to make it easy.

Thank you,`,
  },
  {
    name: 'HR Response',
    subject: 'Re: {{job_role}} at {{company_name}}',
    body: `Hi {{recruiter_name}},

Thank you for reaching out about the {{job_role}} role at {{company_name}}. I'm interested and would like to know more.

Current CTC: 
Expected CTC: 
Notice period: 
Current location: 

Regards,`,
  },
]
