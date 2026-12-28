import { GraduationCap, Briefcase, Stethoscope } from "lucide-react";
import type { FormSchema } from "@/features/form-builder/types/schema";
import type { PrintSettings } from "@/features/form-builder/types/print";

export interface DemoPreset {
  id: string;
  label: string;
  icon: any;
  schema: FormSchema;
  printOverrides: Partial<PrintSettings>;
}

}

export const DEMO_PRESETS: DemoPreset[] = [
  {
    id: "admission",
    label: "University Admission",
    icon: GraduationCap,
    schema: {
      id: "demo_admission_form",
      version: 1,
      title: "University Admission Application",
      description:
        "Complete all required sections carefully. Available in both online stepper and A4 printable formats.",
      settings: {
        submitButtonText: "Submit Application",
        successMessage:
          "Your demo admission application has been captured! Sign up free to collect real responses.",
        isMultiStep: true,
        paperLayout: {
          enabled: true,
          paperSize: "A4",
          orientation: "portrait",
        },
      },
      logic: [],
      sections: [
        {
          id: "adm_step_1",
          title: "Applicant Details",
          description: "Basic personal and contact information",
          columns: 2,
          fields: [
            {
              id: "adm_name",
              type: "text",
              name: "full_name",
              label: "Applicant Full Name",
              placeholder: "e.g. Aarav Sharma",
              required: true,
              layout: { width: "half" },
            },
            {
              id: "adm_email",
              type: "email",
              name: "email",
              label: "Email Address",
              placeholder: "applicant@university.edu",
              required: true,
              layout: { width: "half" },
            },
            {
              id: "adm_phone",
              type: "phone",
              name: "phone",
              label: "Mobile Number",
              placeholder: "+91 98765 43210",
              required: true,
              layout: { width: "half" },
            },
            {
              id: "adm_dob",
              type: "dob",
              name: "dob",
              label: "Date of Birth",
              required: true,
              layout: { width: "half" },
            },
            {
              id: "adm_gender",
              type: "radio",
              name: "gender",
              label: "Gender",
              options: [
                { label: "Male", value: "male" },
                { label: "Female", value: "female" },
                { label: "Other", value: "other" },
              ],
              layout: { width: "half" },
            },
            {
              id: "adm_category",
              type: "select",
              name: "program_level",
              label: "Program Level",
              options: [
                { label: "Undergraduate (B.Tech / B.Sc)", value: "ug" },
                { label: "Postgraduate (M.Tech / MBA)", value: "pg" },
                { label: "Doctoral (Ph.D)", value: "phd" },
              ],
              required: true,
              layout: { width: "half" },
            },
            {
              id: "adm_address",
              type: "address",
              name: "address",
              label: "Permanent Correspondence Address",
              layout: { width: "full" },
            },
          ],
        },
        {
          id: "adm_step_2",
          title: "Academic & Declaration",
          description: "Program preference and applicant declaration",
          columns: 1,
          fields: [
            {
              id: "adm_program",
              type: "radio",
              name: "department",
              label: "Preferred Department",
              options: [
                { label: "Computer Science & AI", value: "cs" },
                { label: "Data Science & Analytics", value: "ds" },
                { label: "Business Administration", value: "mba" },
              ],
              required: true,
            },
            {
              id: "adm_facilities",
              type: "checkbox",
              name: "facilities",
              label: "Additional Campus Services",
              options: [
                { label: "Hostel Accommodation", value: "hostel" },
                { label: "Scholarship Consideration", value: "scholarship" },
                { label: "Campus Transport", value: "transport" },
              ],
            },
            {
              id: "adm_sop",
              type: "textarea",
              name: "statement",
              label: "Statement of Purpose",
              placeholder:
                "Briefly describe your academic background and career goals...",
            },
            {
              id: "adm_sig",
              type: "signature",
              name: "signature",
              label: "Applicant Signature",
              required: true,
            },
          ],
        },
      ],
    },
    printOverrides: {
      paperSize: "A4",
      orientation: "portrait",
      pageBorder: {
        enabled: true,
        color: "#1e3a8a",
        width: 1.5,
        style: "solid",
      },
      margins: { top: 10, right: 12, bottom: 10, left: 12 },
      layout: {
        columns: 2,
        fieldSpacing: 8,
        sectionSpacing: 10,
        showQuestionNumbers: true,
        colorMode: "color",
      },
      fields: {
        adm_name: { style: "box", width: "half", height: 26, answerSpace: 2 },
        adm_email: { style: "box", width: "half", height: 26, answerSpace: 2 },
        adm_phone: {
          style: "digit_boxes",
          width: "half",
          boxWidth: 16,
          boxHeight: 20,
          answerSpace: 2,
        },
        adm_dob: {
          style: "ddmmyyyy",
          width: "half",
          boxWidth: 16,
          boxHeight: 20,
          answerSpace: 2,
        },
        adm_gender: { style: "horizontal", width: "half", answerSpace: 2 },
        adm_category: {
          style: "empty_box",
          width: "half",
          height: 26,
          answerSpace: 2,
        },
        adm_address: {
          style: "multiple_lines",
          lines: 2,
          lineSpacing: 18,
          width: "full",
          answerSpace: 2,
        },
        adm_program: { style: "horizontal", width: "full", answerSpace: 2 },
        adm_facilities: { style: "inline", width: "full", answerSpace: 2 },
        adm_sop: {
          style: "ruled",
          lines: 2,
          lineSpacing: 18,
          width: "full",
          answerSpace: 2,
        },
        adm_sig: {
          style: "signature_date",
          width: "full",
          height: 38,
          answerSpace: 0,
        },
      },
    },
  },
  {
    id: "job",
    label: "Job Application",
    icon: Briefcase,
    schema: {
      id: "demo_job_form",
      version: 1,
      title: "Candidate Job Application",
      description: "Apply for open engineering and product roles.",
      settings: {
        submitButtonText: "Submit Application",
        successMessage: "Application received in demo mode!",
        isMultiStep: true,
      },
      logic: [],
      sections: [
        {
          id: "job_step_1",
          title: "Candidate Profile",
          columns: 2,
          fields: [
            {
              id: "job_name",
              type: "text",
              name: "candidate_name",
              label: "Full Name",
              placeholder: "Enter your full name",
              required: true,
              layout: { width: "half" },
            },
            {
              id: "job_email",
              type: "email",
              name: "email",
              label: "Email",
              placeholder: "you@example.com",
              required: true,
              layout: { width: "half" },
            },
            {
              id: "job_portfolio",
              type: "url",
              name: "portfolio",
              label: "Portfolio / LinkedIn URL",
              placeholder: "https://linkedin.com/in/...",
              layout: { width: "full" },
            },
            {
              id: "job_exp",
              type: "number",
              name: "experience_years",
              label: "Years of Experience",
              placeholder: "e.g. 4",
              layout: { width: "half" },
            },
            {
              id: "job_role",
              type: "select",
              name: "role",
              label: "Position Applied For",
              options: [
                { label: "Full-Stack Engineer", value: "fullstack" },
                { label: "Product Designer", value: "designer" },
                { label: "QA Automation Lead", value: "qa" },
              ],
              required: true,
              layout: { width: "half" },
            },
          ],
        },
        {
          id: "job_step_2",
          title: "Skills & Confirmation",
          columns: 1,
          fields: [
            {
              id: "job_skills",
              type: "checkbox",
              name: "skills",
              label: "Core Technical Skills",
              options: [
                { label: "React / TypeScript", value: "react" },
                { label: "Node.js / Express", value: "node" },
                { label: "MongoDB", value: "mongo" },
                { label: "UI/UX Design", value: "uiux" },
              ],
            },
            {
              id: "job_rating",
              type: "rating",
              name: "self_rating",
              label: "Rate Your Overall Readiness",
            },
            {
              id: "job_sig",
              type: "signature",
              name: "signature",
              label: "Candidate Signature",
            },
          ],
        },
      ],
    },
    printOverrides: {
      paperSize: "Letter",
      orientation: "portrait",
      layout: {
        columns: 2,
        fieldSpacing: 12,
        sectionSpacing: 16,
        showQuestionNumbers: true,
        colorMode: "grayscale",
      },
      fields: {
        job_name: { style: "underline", width: "half" },
        job_email: { style: "underline", width: "half" },
        job_portfolio: { style: "box", width: "full" },
        job_exp: { style: "small_box", width: "half" },
        job_role: { style: "option_list", width: "half" },
        job_skills: { style: "grid", width: "full" },
        job_rating: { style: "numbered_circles", width: "full" },
        job_sig: { style: "signature_line", width: "full" },
      },
    },
  },
  {
    id: "medical",
    label: "Patient Intake",
    icon: Stethoscope,
    schema: {
      id: "demo_medical_form",
      version: 1,
      title: "Patient Medical Intake Form",
      description: "Confidential clinic registration & health screening form.",
      settings: {
        submitButtonText: "Complete Intake",
        successMessage: "Patient intake captured in demo mode!",
        isMultiStep: true,
      },
      logic: [],
      sections: [
        {
          id: "med_step_1",
          title: "Patient Information",
          columns: 2,
          fields: [
            {
              id: "med_name",
              type: "text",
              name: "patient_name",
              label: "Patient Full Name",
              placeholder: "Enter patient name",
              required: true,
              layout: { width: "half" },
            },
            {
              id: "med_dob",
              type: "dob",
              name: "dob",
              label: "Date of Birth",
              required: true,
              layout: { width: "half" },
            },
            {
              id: "med_phone",
              type: "phone",
              name: "emergency_phone",
              label: "Emergency Contact Number",
              required: true,
              layout: { width: "full" },
            },
          ],
        },
        {
          id: "med_step_2",
          title: "Medical Screening",
          columns: 1,
          fields: [
            {
              id: "med_conditions",
              type: "checkbox",
              name: "conditions",
              label: "Existing Conditions (Check all that apply)",
              options: [
                { label: "Diabetes", value: "diabetes" },
                { label: "Hypertension", value: "hypertension" },
                { label: "Asthma", value: "asthma" },
                { label: "Known Drug Allergies", value: "allergies" },
              ],
            },
            {
              id: "med_notes",
              type: "textarea",
              name: "symptoms",
              label: "Current Symptoms / Medications",
              placeholder: "List any current medications or symptoms...",
            },
            {
              id: "med_sig",
              type: "signature",
              name: "consent_sig",
              label: "Patient / Guardian Consent Signature",
              required: true,
            },
          ],
        },
      ],
    },
    printOverrides: {
      paperSize: "A4",
      orientation: "portrait",
      pageBorder: {
        enabled: true,
        color: "#0f766e",
        width: 1.2,
        style: "solid",
      },
      layout: {
        columns: 2,
        fieldSpacing: 12,
        sectionSpacing: 16,
        showQuestionNumbers: true,
        colorMode: "color",
      },
      fields: {
        med_name: { style: "box", width: "half" },
        med_dob: { style: "ddmmyyyy", width: "half" },
        med_phone: { style: "digit_boxes", width: "full" },
        med_conditions: { style: "grid", width: "full" },
        med_notes: { style: "ruled", lines: 3, width: "full" },
        med_sig: { style: "signature_date", width: "full" },
      },
    },
  },
];

