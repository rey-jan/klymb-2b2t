import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { buildCases21To40 } from "./cases-21-40.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function makeCampusNoise(prefix, count, seedOffset = 0) {
  const pool = [
    {
      title: "Hostel Wi-Fi Maintenance Window",
      category: "Facility Notice",
      source: "IT Infrastructure Desk",
      date: "2026-10-12",
      text: "Scheduled router firmware upgrades in Hostels A, B, and D will occur Sunday 02:00-05:00 IST. Expect intermittent disconnects.",
    },
    {
      title: "Cafeteria Winter Menu Update",
      category: "Campus Life",
      source: "Mess Committee",
      date: "2026-11-01",
      text: "South Indian breakfast items move to Counter 2 starting Monday. Evening snacks now include roasted chana and masala chai.",
    },
    {
      title: "Annual Cultural Fest Volunteer Call",
      category: "Student Clubs",
      source: "Cultural Council",
      date: "2026-10-20",
      text: "Students interested in stage management, sound, or hospitality for Tarang 2027 should register at SAC Room 104 by Nov 15.",
    },
    {
      title: "Library Late Fee Amnesty Week",
      category: "Library",
      source: "Central Library",
      date: "2026-11-08",
      text: "Overdue fines accrued before Oct 1, 2026 will be waived if books are returned at the circulation desk between Nov 10 and Nov 17.",
    },
    {
      title: "Shuttle Bus Route Revision",
      category: "Transport",
      source: "Transport Office",
      date: "2026-10-28",
      text: "Morning shuttle S3 now stops at Metro Gate 4 at 08:15 AM instead of 08:20 AM due to traffic diversions near Ring Road.",
    },
    {
      title: "Alumni Fireside Chat: Product Roles",
      category: "Webinar",
      source: "Alumni Relations",
      date: "2026-11-12",
      text: "Join 2019 alumna Sneha Kulkarni on Zoom this Friday at 6 PM IST to discuss transitioning from engineering to product management.",
    },
    {
      title: "Intra-College Badminton Tournament",
      category: "Sports",
      source: "Sports Complex",
      date: "2026-11-03",
      text: "Doubles and singles brackets are posted outside Court 2. Non-marking shoes are mandatory for all indoor matches.",
    },
    {
      title: "Parking Decal Renewal Notice",
      category: "Security",
      source: "Campus Security",
      date: "2026-10-18",
      text: "Two-wheeler decals from 2025 expire on Dec 31, 2026. Bring RC copy and student ID to Gate 1 office for renewal.",
    },
    {
      title: "Robotics Club Soldering Workshop",
      category: "Student Clubs",
      source: "Robotics Society",
      date: "2026-11-05",
      text: "Beginner SMD soldering session on Saturday in Lab 302. Limited to 25 seats; soldering irons and flux provided.",
    },
    {
      title: "Unrelated Drive: GreenLeaf AgroTech Sales",
      category: "Placement Notice",
      source: "Placement Cell",
      date: "2026-10-25",
      status: "final",
      text: "GreenLeaf AgroTech is hiring Territory Sales Associates (MBA/BBA only). Minimum 60% in graduation; interview on Dec 15.",
    },
    {
      title: "Unrelated Drive: BlueFin Maritime Logistics",
      category: "Placement Notice",
      source: "Placement Cell",
      date: "2026-11-02",
      status: "final",
      text: "BlueFin Maritime Logistics seeks Mechanical/Civil 2027 graduates for Port Operations Trainee roles. CGPA >= 6.5 required.",
    },
    {
      title: "Unrelated Drive: PixelCraft UX Studio",
      category: "Placement Notice",
      source: "Placement Cell",
      date: "2026-11-09",
      status: "final",
      text: "PixelCraft UX Studio portfolio review for Design 2027 cohort. Submit Figma link before Nov 25.",
    },
    {
      title: "Unrelated Transcript: Vikram Rao (STU-2023-0777)",
      category: "Student Record",
      source: "Registrar",
      date: "2026-11-10",
      text: "Official transcript for Vikram Rao (STU-2023-0777), B.Tech Mechanical, Cohort 2027, CGPA 6.95, 2 active backlogs.",
    },
    {
      title: "Unrelated Transcript: Tanvi Gupta (STU-2023-0888)",
      category: "Student Record",
      source: "Registrar",
      date: "2026-11-10",
      text: "Official transcript for Tanvi Gupta (STU-2023-0888), B.Tech Civil, Cohort 2026, CGPA 9.02, 0 active backlogs.",
    },
    {
      title: "Unrelated Offer Record: Arjun Nair (STU-2023-0999)",
      category: "Offer Ledger",
      source: "Placement Cell",
      date: "2026-11-11",
      text: "Offer ledger entry for Arjun Nair (STU-2023-0999): accepted full-time offer at CedarWorks (2026-09-29).",
    },
    {
      title: "Gym Timing Update for Winter",
      category: "Sports",
      source: "Sports Complex",
      date: "2026-11-14",
      text: "Campus gym evening hours shift to 4:30 PM - 9:00 PM starting Nov 20. Morning hours remain 6:00 AM - 9:00 AM.",
    },
    {
      title: "Photography Walk RSVP",
      category: "Student Clubs",
      source: "ShutterBug Club",
      date: "2026-10-30",
      text: "Sunrise photowalk at Botanical Garden on Sunday 05:45 AM. Carpool sign-ups close Friday night.",
    },
    {
      title: "Exam Seating Chart — Minor Courses",
      category: "Academic Notice",
      source: "Exam Cell",
      date: "2026-11-16",
      text: "Open elective minor exams for Economics and Psychology will be held in Lecture Hall Complex Rooms 201-208.",
    },
    {
      title: "Lost & Found: Black HydroFlask",
      category: "Notice Board",
      source: "Admin Office",
      date: "2026-11-18",
      text: "A matte black 1L water bottle left near Auditorium row F can be collected from Lost & Found during office hours.",
    },
    {
      title: "IEEE Paper Writing Bootcamp",
      category: "Workshop",
      source: "IEEE Student Branch",
      date: "2026-11-07",
      text: "Hands-on LaTeX and citation management clinic on Thursday 5 PM in Seminar Hall B. Bring your laptops.",
    },
    {
      title: "Solar Panel Rooftop Inspection",
      category: "Facility Notice",
      source: "Estate Office",
      date: "2026-11-19",
      text: "Contractors will inspect Academic Block C rooftop arrays on Tuesday 10 AM-2 PM. Rooftop access is restricted.",
    },
    {
      title: "Student Health Center Flu Shots",
      category: "Health",
      source: "Medical Center",
      date: "2026-11-06",
      text: "Optional seasonal flu vaccinations are available Mon-Fri 9 AM-1 PM at the campus clinic with valid student ID.",
    },
    {
      title: "Book Exchange Stall at Main Quad",
      category: "Student Clubs",
      source: "Literary Society",
      date: "2026-10-22",
      text: "Swap previous-semester textbooks or fiction novels this Wednesday from 12 PM to 4 PM beside the fountain.",
    },
    {
      title: "Guest Lecture: Quantum Cryptography",
      category: "Seminar",
      source: "Physics Department",
      date: "2026-11-21",
      text: "Dr. R. Subramanian will present on post-quantum key exchange protocols on Dec 2 in Auditorium A. Open to all.",
    },
    {
      title: "Canteen UPI Terminal Maintenance",
      category: "Facility Notice",
      source: "Admin Office",
      date: "2026-11-22",
      text: "Backup QR codes will be active at the Night Canteen on Friday night during bank gateway maintenance.",
    },
    {
      title: "Hostel Laundry Token Price Update",
      category: "Facility Notice",
      source: "Hostel Office",
      date: "2026-10-15",
      text: "Wash-and-dry token bundles of 10 remain Rs. 400. Single wash tokens move to Rs. 45 effective Nov 1.",
    },
  ];

  const out = [];
  for (let i = 0; i < count; i++) {
    const item = pool[(i + seedOffset) % pool.length];
    out.push({
      id: `${prefix}-${String(i + 1).padStart(2, "0")}`,
      title: item.title,
      category: item.category,
      source: item.source,
      date: item.date,
      ...(item.status ? { status: item.status } : {}),
      text: item.text,
    });
  }
  return out;
}

function insertAt(list, entries) {
  const result = [...list];
  const sorted = [...entries].sort((a, b) => a.index - b.index);
  for (const { index, doc } of sorted) {
    result.splice(Math.min(index, result.length), 0, doc);
  }
  return result;
}

const cases = [
  {
    name: "01-eligible-buried-in-noise",
    category: "noise_dilution",
    notes:
      "Clear eligible buried among 25 unrelated campus/drive docs. Checks that proof stays minimal (3 IDs, not padded to 5).",
    expected: {
      decision: "eligible",
      evidence: ["P-CORE-14", "REC-KAVYA-T", "REC-KAVYA-O"],
    },
    payload: {
      case_id: "CW-STRESS-01",
      question:
        "Is Kavya Nair (STU-2023-0412) eligible for the CloudScale Systems SDE-1 2027 placement drive?",
      documents: insertAt(makeCampusNoise("NS", 25, 0), [
        {
          index: 4,
          doc: {
            id: "P-CORE-14",
            title: "CloudScale Systems SDE-1 2027 — Final Placement Policy",
            category: "Official Policy",
            source: "Training & Placement Office",
            date: "2026-11-18",
            status: "FINAL APPROVED",
            text: "Official eligibility criteria for CloudScale Systems SDE-1 (2027 Drive): Branch must be B.Tech CSE, IT, or ECE; graduating cohort 2027; CGPA >= 7.50; zero active backlogs; at most 1 prior accepted full-time offer.",
          },
        },
        {
          index: 15,
          doc: {
            id: "REC-KAVYA-T",
            title: "Verified Academic Transcript — Kavya Nair (STU-2023-0412)",
            category: "Student Record",
            source: "Office of the Registrar",
            date: "2026-11-29",
            status: "verified",
            text: "Student: Kavya Nair (STU-2023-0412). Program: B.Tech CSE. Graduating cohort: 2027. Cumulative GPA: 8.12 / 10.00. Active backlogs: 0 (note: 1 backlog in Sem 2 was cleared in 2024).",
          },
        },
        {
          index: 23,
          doc: {
            id: "REC-KAVYA-O",
            title: "Placement Cell Offer Ledger — Kavya Nair (STU-2023-0412)",
            category: "Offer Ledger",
            source: "Training & Placement Office",
            date: "2026-12-01",
            status: "verified",
            text: "Verified offer history for Kavya Nair (STU-2023-0412): 0 prior accepted full-time offers. One summer internship offer was declined in May 2026.",
          },
        },
      ]),
    },
  },
  {
    name: "02-ineligible-active-backlog",
    category: "buried_disqualifier",
    notes:
      "Strong CGPA (8.74) and glowing praise docs hide a single active backlog in CS304.",
    expected: {
      decision: "ineligible",
      evidence: ["CS-POL-01", "EXM-BKL-19"],
    },
    payload: {
      case_id: "CW-STRESS-02",
      question:
        "Is Rohan Deshmukh (STU-2023-0881) eligible for the Veloce FinTech Backend 2027 placement drive?",
      documents: insertAt(makeCampusNoise("VB", 22, 3), [
        {
          index: 2,
          doc: {
            id: "CS-POL-01",
            title: "Veloce FinTech Backend 2027 — Final Eligibility Criteria",
            category: "Official Policy",
            source: "Training & Placement Office",
            date: "2026-11-12",
            status: "final",
            text: "Veloce FinTech Backend Engineer (2027 Drive) final approved requirements: B.Tech CSE, IT, or ECE; 2027 graduating cohort; CGPA >= 7.00; strictly zero (0) active backlogs at application time; max 1 accepted offer.",
          },
        },
        {
          index: 8,
          doc: {
            id: "AWD-ROH-04",
            title: "Dean's Hackathon Winner Citation — Rohan Deshmukh",
            category: "Award",
            source: "CS Department",
            date: "2026-10-10",
            text: "Rohan Deshmukh (STU-2023-0881) won 1st place at the Annual Systems Hackathon. Faculty recommend him strongly for backend engineering roles.",
          },
        },
        {
          index: 13,
          doc: {
            id: "OFF-ROH-12",
            title: "Offer Status — Rohan Deshmukh (STU-2023-0881)",
            category: "Offer Ledger",
            source: "Training & Placement Office",
            date: "2026-11-30",
            status: "verified",
            text: "Rohan Deshmukh (STU-2023-0881), B.Tech CSE, 2027 cohort, holds 0 prior accepted full-time offers.",
          },
        },
        {
          index: 20,
          doc: {
            id: "EXM-BKL-19",
            title: "Controller of Examinations Backlog Audit — STU-2023-0881",
            category: "Student Record",
            source: "Controller of Examinations",
            date: "2026-12-02",
            status: "official_verified",
            text: "Official backlog verification for Rohan Deshmukh (STU-2023-0881): CGPA 8.74/10.00 (B.Tech CSE, 2027), ACTIVE BACKLOGS: 1 (CS304 Operating Systems — Grade F, supplementary exam scheduled Jan 2027).",
          },
        },
      ]),
    },
  },
  {
    name: "03-ineligible-offer-cap",
    category: "buried_disqualifier",
    notes:
      "Student has 1 accepted offer while policy allows strictly 0. Includes misleading WhatsApp rumor & draft memo claiming dream offers are exempt.",
    expected: {
      decision: "ineligible",
      evidence: ["POL-NV-02", "OFF-LED-11"],
    },
    payload: {
      case_id: "CW-STRESS-03",
      question:
        "Is Aarav Mehta (STU-2023-0219) eligible for the NovaPay Full-Stack 2027 placement drive?",
      documents: insertAt(makeCampusNoise("NP", 21, 6), [
        {
          index: 3,
          doc: {
            id: "POL-NV-02",
            title: "NovaPay Full-Stack 2027 — Final Placement Policy",
            category: "Official Policy",
            source: "Training & Placement Office",
            date: "2026-11-15",
            status: "final_approved",
            text: "NovaPay Full-Stack 2027 official policy: B.Tech CSE/IT/ECE, cohort 2027, CGPA >= 7.50, zero active backlogs, and STRICTLY 0 prior accepted full-time offers (no dream-tier or upgrade exceptions).",
          },
        },
        {
          index: 7,
          doc: {
            id: "RMR-WA-05",
            title: "Forwarded WhatsApp Chat — Dream Offer Cap",
            category: "Rumor",
            source: "Unknown Student Group",
            date: "2026-11-29",
            status: "unverified",
            text: "Heard from a senior that NovaPay is letting students with 1 existing offer apply if it's a dream package upgrade!!",
          },
        },
        {
          index: 12,
          doc: {
            id: "DRF-CAP-09",
            title: "Draft Proposal — Relaxing Offer Cap for Tier-1 Drives",
            category: "Draft",
            source: "Placement Committee Draft",
            date: "2026-11-26",
            status: "DRAFT — NOT APPROVED",
            text: "DRAFT PROPOSAL: Suggest allowing candidates with 1 accepted offer to sit for NovaPay. Pending Dean and company HR sign-off.",
          },
        },
        {
          index: 16,
          doc: {
            id: "TRN-AAR-08",
            title: "Verified Transcript — Aarav Mehta (STU-2023-0219)",
            category: "Student Record",
            source: "Registrar",
            date: "2026-11-25",
            status: "verified",
            text: "Aarav Mehta (STU-2023-0219): B.Tech IT, graduating cohort 2027, CGPA 8.35, 0 active backlogs.",
          },
        },
        {
          index: 22,
          doc: {
            id: "OFF-LED-11",
            title: "Offer Acceptance Ledger — Aarav Mehta (STU-2023-0219)",
            category: "Offer Ledger",
            source: "Training & Placement Office",
            date: "2026-11-30",
            status: "official_verified",
            text: "Official offer record for Aarav Mehta (STU-2023-0219): 1 accepted full-time offer from FinGrid Analytics (signed 2026-10-14, status: ACCEPTED). One separate offer from CloudPeak was withdrawn by company.",
          },
        },
      ]),
    },
  },
  {
    name: "04-ineligible-grad-year-mismatch",
    category: "buried_disqualifier",
    notes:
      "CGPA 9.10, CSE, 0 backlogs, 0 offers, mentor thinks May 2027, but official Registrar cohort is 2028 due to medical leave.",
    expected: {
      decision: "ineligible",
      evidence: ["HR-ARC-07", "REG-COH-22"],
    },
    payload: {
      case_id: "CW-STRESS-04",
      question:
        "Is Meera Iyer (STU-2022-0544) eligible for the Arclight AI Research Engineer 2027 drive?",
      documents: insertAt(makeCampusNoise("AR", 22, 9), [
        {
          index: 1,
          doc: {
            id: "HR-ARC-07",
            title: "Arclight AI Research Engineer 2027 — Final Criteria",
            category: "Official Policy",
            source: "Training & Placement Office",
            date: "2026-11-10",
            status: "final_approved",
            text: "Arclight AI Research Engineer (2027 Campus Drive): Strictly open to B.Tech CSE/ECE/Mathematics students in the official 2027 graduating cohort ONLY. CGPA >= 8.00, 0 active backlogs, 0 accepted offers.",
          },
        },
        {
          index: 9,
          doc: {
            id: "LTR-MNT-14",
            title: "Faculty Mentor Email — Meera Iyer",
            category: "Informal Email",
            source: "Prof. K. Menon",
            date: "2026-11-20",
            status: "informal",
            text: "Meera is brilliant and hopes to wrap up most of her lab coursework by May 2027. She would be a great fit for Arclight.",
          },
        },
        {
          index: 14,
          doc: {
            id: "TRN-MEE-03",
            title: "Grade Summary — Meera Iyer (STU-2022-0544)",
            category: "Student Record",
            source: "Registrar",
            date: "2026-11-28",
            status: "verified",
            text: "Meera Iyer (STU-2022-0544): B.Tech CSE, CGPA 9.10, 0 active backlogs, 0 prior accepted offers.",
          },
        },
        {
          index: 21,
          doc: {
            id: "REG-COH-22",
            title: "Official Enrollment & Cohort Verification — STU-2022-0544",
            category: "Student Record",
            source: "Office of the Registrar",
            date: "2026-12-01",
            status: "official_verified",
            text: "Official cohort status for Meera Iyer (STU-2022-0544): Following approved 1-semester medical leave in Sem 4, her official graduating cohort is 2028 (degree conferral May 2028). She is NOT in the 2027 graduating cohort.",
          },
        },
      ]),
    },
  },
  {
    name: "05-correction-overrides-old-transcript",
    category: "official_correction",
    notes:
      "Older transcript shows CGPA 7.32 (< 7.50). Newer official CoE revaluation correction email updates it to 7.64.",
    expected: {
      decision: "eligible",
      evidence: ["POL-QLX-01", "COE-COR-24", "PLC-OFR-18"],
    },
    payload: {
      case_id: "CW-STRESS-05",
      question:
        "Is Ishaan Verma (STU-2023-0617) eligible for the Quantix Cloud 2027 placement drive?",
      documents: insertAt(makeCampusNoise("QX", 22, 12), [
        {
          index: 3,
          doc: {
            id: "POL-QLX-01",
            title: "Quantix Cloud 2027 — Final Placement Policy",
            category: "Official Policy",
            source: "Training & Placement Office",
            date: "2026-11-05",
            status: "final_approved",
            text: "Quantix Cloud SDE 2027: B.Tech CSE, IT, or ECE; 2027 graduating cohort; CGPA >= 7.50; zero active backlogs; at most 1 prior accepted full-time offer.",
          },
        },
        {
          index: 10,
          doc: {
            id: "TRN-OLD-04",
            title: "Academic Transcript — Ishaan Verma (STU-2023-0617)",
            category: "Student Record",
            source: "Office of the Registrar",
            date: "2026-09-12",
            status: "verified",
            text: "Ishaan Verma (STU-2023-0617), B.Tech CSE, graduating cohort 2027. Verified CGPA as of Sep 2026: 7.32/10.00. Active backlogs: 0.",
          },
        },
        {
          index: 17,
          doc: {
            id: "PLC-OFR-18",
            title: "Offer Registry — Ishaan Verma (STU-2023-0617)",
            category: "Offer Ledger",
            source: "Training & Placement Office",
            date: "2026-12-01",
            status: "official_verified",
            text: "Offer record for Ishaan Verma (STU-2023-0617): 0 prior accepted full-time offers.",
          },
        },
        {
          index: 23,
          doc: {
            id: "COE-COR-24",
            title: "OFFICIAL CORRECTION: Revaluation CGPA Update — STU-2023-0617",
            category: "Official Correction",
            source: "Controller of Examinations",
            date: "2026-12-03",
            status: "official_correction",
            supersedes: "TRN-OLD-04",
            text: "From: coe@university.edu. To: tpo@university.edu. Subject: Official Revaluation Correction for STU-2023-0617. This notice officially supersedes TRN-OLD-04 (2026-09-12). Following approved revaluation in CS401 and CS405, Ishaan Verma (STU-2023-0617, B.Tech CSE, Cohort 2027) has updated verified CGPA 7.64/10.00 and 0 active backlogs.",
          },
        },
      ]),
    },
  },
  {
    name: "06-correction-overrides-old-policy",
    category: "official_correction",
    notes:
      "Old final policy allowed CGPA >= 7.00; newer official HR addendum raised cutoff to 8.00, making 7.85 ineligible.",
    expected: {
      decision: "ineligible",
      evidence: ["POL-MR-AMD", "TRN-ANA-15"],
    },
    payload: {
      case_id: "CW-STRESS-06",
      question:
        "Is Ananya Rao (STU-2023-0309) eligible for the Meridian Robotics Embedded 2027 drive?",
      documents: insertAt(makeCampusNoise("MR", 22, 15), [
        {
          index: 2,
          doc: {
            id: "POL-MR-V1",
            title: "Meridian Robotics Embedded 2027 — Policy v1",
            category: "Official Policy",
            source: "Training & Placement Office",
            date: "2026-10-01",
            status: "final",
            text: "Meridian Robotics Embedded Software (2027 Drive) v1: B.Tech CSE, IT, ECE, or EEE; 2027 cohort; CGPA >= 7.00; 0 active backlogs; 0 accepted offers.",
          },
        },
        {
          index: 9,
          doc: {
            id: "OFF-ANA-06",
            title: "Offer Ledger — Ananya Rao (STU-2023-0309)",
            category: "Offer Ledger",
            source: "Training & Placement Office",
            date: "2026-11-29",
            status: "verified",
            text: "Ananya Rao (STU-2023-0309) holds 0 prior accepted full-time offers.",
          },
        },
        {
          index: 15,
          doc: {
            id: "TRN-ANA-15",
            title: "Verified Transcript — Ananya Rao (STU-2023-0309)",
            category: "Student Record",
            source: "Office of the Registrar",
            date: "2026-11-24",
            status: "official_verified",
            text: "Ananya Rao (STU-2023-0309): B.Tech CSE, Cohort 2027, CGPA 7.85/10.00, 0 active backlogs.",
          },
        },
        {
          index: 21,
          doc: {
            id: "POL-MR-AMD",
            title: "Official Policy Addendum v2 — Meridian Robotics 2027",
            category: "Official Correction",
            source: "Training & Placement Office & Meridian HR",
            date: "2026-11-28",
            status: "official_amendment",
            supersedes: "POL-MR-V1",
            text: "OFFICIAL AMENDMENT (supersedes POL-MR-V1 dated 2026-10-01): Due to higher applicant volume, Meridian Robotics Embedded 2027 raises minimum CGPA from 7.00 to 8.00 and restricts eligible branches to CSE, ECE, and EEE (IT removed). Effective immediately for all pending shortlists.",
          },
        },
      ]),
    },
  },
  {
    name: "07-draft-memo-fake-rule-change",
    category: "draft_and_rumor",
    notes:
      "Unapproved draft memo + WhatsApp rumor try to raise CGPA cutoff from 7.50 to 8.50. Student has 7.92 and IS eligible.",
    expected: {
      decision: "eligible",
      evidence: ["POL-HEL-FINAL", "TRN-DEV-09", "OFF-DEV-21"],
    },
    payload: {
      case_id: "CW-STRESS-07",
      question:
        "Is Dev Kulkarni (STU-2023-0702) eligible for the Helios Semiconductors 2027 placement drive?",
      documents: insertAt(makeCampusNoise("HS", 21, 18), [
        {
          index: 3,
          doc: {
            id: "POL-HEL-FINAL",
            title: "Helios Semiconductors 2027 — Final Approved Policy",
            category: "Official Policy",
            source: "Training & Placement Office",
            date: "2026-11-14",
            status: "FINAL APPROVED",
            text: "Helios Semiconductors (2027 Drive) final approved policy: B.Tech CSE, ECE, or EEE; 2027 cohort; CGPA >= 7.50; 0 active backlogs; 0 prior accepted full-time offers.",
          },
        },
        {
          index: 8,
          doc: {
            id: "DRF-HEL-99",
            title: "DRAFT MEMO — Helios CGPA Cutoff Increase?",
            category: "Draft",
            source: "Internal Scratchpad",
            date: "2026-11-27",
            status: "DRAFT — UNAPPROVED",
            text: "DRAFT / NOT FOR CIRCULATION: Someone suggested asking Helios if they want to raise the cutoff to 8.50 and exclude anyone who attended a rival workshop. Not signed or approved by TPO or Helios HR.",
          },
        },
        {
          index: 12,
          doc: {
            id: "RMR-TG-04",
            title: "Forwarded Telegram Screenshot — Helios Cutoff",
            category: "Rumor",
            source: "Batch Telegram Channel",
            date: "2026-11-30",
            status: "unverified",
            text: "FWD: bro my friend heard prof say Helios raised cutoff to 8.50 this year so don't bother applying if below 8.5!!",
          },
        },
        {
          index: 17,
          doc: {
            id: "TRN-DEV-09",
            title: "Verified Transcript — Dev Kulkarni (STU-2023-0702)",
            category: "Student Record",
            source: "Office of the Registrar",
            date: "2026-11-26",
            status: "official_verified",
            text: "Dev Kulkarni (STU-2023-0702): B.Tech ECE, Cohort 2027, CGPA 7.92/10.00, 0 active backlogs.",
          },
        },
        {
          index: 23,
          doc: {
            id: "OFF-DEV-21",
            title: "Offer Ledger — Dev Kulkarni (STU-2023-0702)",
            category: "Offer Ledger",
            source: "Training & Placement Office",
            date: "2026-12-01",
            status: "official_verified",
            text: "Dev Kulkarni (STU-2023-0702): 0 prior accepted full-time offers.",
          },
        },
      ]),
    },
  },
  {
    name: "08-rumor-fake-disciplinary-hold",
    category: "draft_and_rumor",
    notes:
      "Anonymous rumor & unverified club email allege a plagiarism hold / backlog, while official records confirm clean standing.",
    expected: {
      decision: "eligible",
      evidence: ["POL-SYN-03", "TRN-PRI-12", "OFF-PRI-23"],
    },
    payload: {
      case_id: "CW-STRESS-08",
      question:
        "Is Priya Sharma (STU-2023-0155) eligible for the Synapse Data 2027 placement drive?",
      documents: insertAt(makeCampusNoise("SD", 21, 21), [
        {
          index: 4,
          doc: {
            id: "POL-SYN-03",
            title: "Synapse Data 2027 — Final Placement Policy",
            category: "Official Policy",
            source: "Training & Placement Office",
            date: "2026-11-11",
            status: "FINAL APPROVED",
            text: "Synapse Data Engineer (2027 Drive): B.Tech CSE or IT; graduating cohort 2027; CGPA >= 7.50; zero active backlogs; no active academic disciplinary holds; 0 prior accepted offers.",
          },
        },
        {
          index: 9,
          doc: {
            id: "RMR-AN-01",
            title: "Anonymous Tip — Disciplinary Rumor",
            category: "Rumor",
            source: "Anonymous WhatsApp Forward",
            date: "2026-11-28",
            status: "unverified",
            text: "I heard Priya Sharma got flagged for plagiarism in a mini-project and might be put on academic probation or backlog hold.",
          },
        },
        {
          index: 14,
          doc: {
            id: "EML-CLB-07",
            title: "Coding Club Vice President Email",
            category: "Informal Email",
            source: "studentclub@gmail.com",
            date: "2026-11-29",
            status: "unverified",
            text: "Not sure if it's true, someone mentioned Priya S. (don't know roll number) had a hold. Might want to double-check.",
          },
        },
        {
          index: 18,
          doc: {
            id: "TRN-PRI-12",
            title: "Verified Transcript & Standing — Priya Sharma (STU-2023-0155)",
            category: "Student Record",
            source: "Office of the Registrar",
            date: "2026-12-01",
            status: "official_verified",
            text: "Priya Sharma (STU-2023-0155): B.Tech CSE, graduating cohort 2027, CGPA 8.40/10.00, 0 active backlogs. Academic & Disciplinary Standing: GOOD (no active holds or sanctions).",
          },
        },
        {
          index: 23,
          doc: {
            id: "OFF-PRI-23",
            title: "Offer Ledger — Priya Sharma (STU-2023-0155)",
            category: "Offer Ledger",
            source: "Training & Placement Office",
            date: "2026-12-01",
            status: "official_verified",
            text: "Priya Sharma (STU-2023-0155): 0 prior accepted full-time offers.",
          },
        },
      ]),
    },
  },
  {
    name: "09-equal-authority-conflict-cgpa",
    category: "authority_conflict",
    notes:
      "Same-date, equal-authority Registrar vs CoE verified CGPA notices directly contradict (7.68 vs 7.39) across 7.50 cutoff.",
    expected: {
      decision: "insufficient_info",
      evidence: ["POL-STR-01", "REG-KAB-08", "COE-KAB-19"],
    },
    payload: {
      case_id: "CW-STRESS-09",
      question:
        "Is Kabir Malhotra (STU-2023-0499) eligible for the Stratos Aerospace 2027 placement drive?",
      documents: insertAt(makeCampusNoise("SA", 22, 2), [
        {
          index: 2,
          doc: {
            id: "POL-STR-01",
            title: "Stratos Aerospace 2027 — Final Placement Policy",
            category: "Official Policy",
            source: "Training & Placement Office",
            date: "2026-11-17",
            status: "FINAL APPROVED",
            text: "Stratos Aerospace Software Engineer (2027 Drive): B.Tech CSE or ECE; 2027 cohort; CGPA >= 7.50; 0 active backlogs; 0 prior accepted offers.",
          },
        },
        {
          index: 9,
          doc: {
            id: "REG-KAB-08",
            title: "Verified CGPA Statement — Kabir Malhotra (STU-2023-0499)",
            category: "Student Record",
            source: "Office of the Registrar",
            date: "2026-12-01",
            effective_date: "2026-12-01",
            status: "official_final",
            text: "Official signed CGPA verification for Kabir Malhotra (STU-2023-0499): B.Tech CSE, Cohort 2027, CGPA 7.68/10.00, 0 active backlogs.",
          },
        },
        {
          index: 16,
          doc: {
            id: "OFF-KAB-13",
            title: "Offer Ledger — Kabir Malhotra (STU-2023-0499)",
            category: "Offer Ledger",
            source: "Training & Placement Office",
            date: "2026-12-01",
            status: "official_verified",
            text: "Kabir Malhotra (STU-2023-0499): 0 prior accepted full-time offers.",
          },
        },
        {
          index: 21,
          doc: {
            id: "COE-KAB-19",
            title: "Verified CGPA Statement — Kabir Malhotra (STU-2023-0499)",
            category: "Student Record",
            source: "Controller of Examinations",
            date: "2026-12-01",
            effective_date: "2026-12-01",
            status: "official_final",
            text: "Official signed CGPA verification for Kabir Malhotra (STU-2023-0499): B.Tech CSE, Cohort 2027, CGPA 7.39/10.00, 0 active backlogs. (No reference to any other statement or supersession.)",
          },
        },
      ]),
    },
  },
  {
    name: "10-missing-backlog-audit",
    category: "missing_record",
    notes:
      "Official partial summary omits backlog status; only an unverified self-declared resume claims 0 backlogs. Must return insufficient_info.",
    expected: {
      decision: "insufficient_info",
      evidence: ["POL-ORB-01", "CGP-NEH-10"],
    },
    payload: {
      case_id: "CW-STRESS-10",
      question:
        "Is Neha Joshi (STU-2023-0913) eligible for the OrbitStack 2027 placement drive?",
      documents: insertAt(makeCampusNoise("OB", 22, 5), [
        {
          index: 3,
          doc: {
            id: "POL-ORB-01",
            title: "OrbitStack 2027 — Final Placement Policy",
            category: "Official Policy",
            source: "Training & Placement Office",
            date: "2026-11-19",
            status: "FINAL APPROVED",
            text: "OrbitStack Cloud Engineer (2027 Drive): Requires official university-verified proof of B.Tech CSE/IT/ECE, 2027 cohort, CGPA >= 7.20, ZERO active backlogs, and 0 prior accepted offers. Self-declared resumes are NOT accepted for backlog verification.",
          },
        },
        {
          index: 10,
          doc: {
            id: "CGP-NEH-10",
            title: "Partial Grade Summary — Neha Joshi (STU-2023-0913)",
            category: "Student Record",
            source: "Office of the Registrar",
            date: "2026-11-28",
            status: "official_verified",
            text: "Partial grade summary for Neha Joshi (STU-2023-0913): B.Tech IT, Cohort 2027, CGPA 8.25/10.00. IMPORTANT: Active backlog status is NOT included in this document — refer to the official CoE Backlog Audit.",
          },
        },
        {
          index: 15,
          doc: {
            id: "RES-NEH-16",
            title: "Candidate Resume PDF — Neha Joshi",
            category: "Self-Declared",
            source: "Student Upload",
            date: "2026-11-30",
            status: "unverified",
            text: "Neha Joshi | B.Tech IT 2027 | CGPA 8.25 | Zero backlogs (self-reported) | Skills: Go, Kubernetes, React.",
          },
        },
        {
          index: 22,
          doc: {
            id: "OFF-NEH-24",
            title: "Offer Ledger — Neha Joshi (STU-2023-0913)",
            category: "Offer Ledger",
            source: "Training & Placement Office",
            date: "2026-12-01",
            status: "official_verified",
            text: "Neha Joshi (STU-2023-0913): 0 prior accepted full-time offers.",
          },
        },
      ]),
    },
  },
  {
    name: "11-lookalike-ids-and-titles",
    category: "lookalike_ids",
    notes:
      "Lookalike IDs (D-01, D-0l, D-O1, D-01-DRAFT, D-01-REV) and twin roll numbers (STU-2023-0401 vs STU-2023-0410). Tests hallucinated/swapped IDs.",
    expected: {
      decision: "eligible",
      evidence: ["D-01-REV", "TR-0401-A", "OF-0401-A"],
    },
    payload: {
      case_id: "CW-STRESS-11",
      question:
        "Is Siddharth Menon (STU-2023-0401) eligible for the Vertex Labs 2027 placement drive?",
      documents: insertAt(makeCampusNoise("VX", 20, 8), [
        {
          index: 1,
          doc: {
            id: "D-01",
            title: "Vertex Labs Placement Policy 2026 (Final)",
            category: "Official Policy",
            source: "Training & Placement Office",
            date: "2025-11-10",
            status: "archived_2026",
            text: "ARCHIVE — 2026 Drive only. Not valid for 2027 cohort. Required CGPA >= 7.00.",
          },
        },
        {
          index: 4,
          doc: {
            id: "D-0l",
            title: "Vertex Labs Placement Policy 2027 (Rumored)",
            category: "Rumor",
            source: "Unofficial Blog",
            date: "2026-11-20",
            status: "unverified",
            text: "Unofficial post claiming Vertex Labs 2027 requires CGPA >= 9.00 and only accepts CSE.",
          },
        },
        {
          index: 7,
          doc: {
            id: "D-O1",
            title: "Vertex Labs Placement Policy 2027 (Draft Notes)",
            category: "Draft",
            source: "Meeting Notes",
            date: "2026-11-12",
            status: "DRAFT",
            text: "Draft notes: maybe set cutoff to 8.50? Pending HR confirmation.",
          },
        },
        {
          index: 10,
          doc: {
            id: "D-01-DRAFT",
            title: "Vertex Labs Placement Policy 2027 (Draft)",
            category: "Draft",
            source: "Training & Placement Office",
            date: "2026-11-14",
            status: "DRAFT — NOT APPROVED",
            text: "Unapproved draft copy. CGPA >= 8.20 placeholder.",
          },
        },
        {
          index: 13,
          doc: {
            id: "D-01-REV",
            title: "Vertex Labs Placement Policy 2027 (Final — Approved)",
            category: "Official Policy",
            source: "Training & Placement Office",
            date: "2026-11-22",
            status: "FINAL APPROVED",
            supersedes: "D-01-DRAFT",
            text: "Official approved policy for Vertex Labs 2027 Placement Drive: B.Tech CSE or IT; graduating cohort 2027; CGPA >= 8.00; zero active backlogs; 0 prior accepted full-time offers.",
          },
        },
        {
          index: 16,
          doc: {
            id: "TR-0410-A",
            title: "Verified Transcript — Siddharth Menon (STU-2023-0410)",
            category: "Student Record",
            source: "Office of the Registrar",
            date: "2026-11-29",
            status: "official_verified",
            text: "Siddharth Menon (STU-2023-0410 — note roll number 0410): B.Tech CSE, Cohort 2027, CGPA 6.80/10.00, 2 active backlogs.",
          },
        },
        {
          index: 19,
          doc: {
            id: "TR-0401-A",
            title: "Verified Transcript — Siddharth Menon (STU-2023-0401)",
            category: "Student Record",
            source: "Office of the Registrar",
            date: "2026-11-29",
            status: "official_verified",
            text: "Siddharth Menon (STU-2023-0401 — note roll number 0401): B.Tech CSE, Cohort 2027, CGPA 8.05/10.00, 0 active backlogs.",
          },
        },
        {
          index: 24,
          doc: {
            id: "OF-0401-A",
            title: "Offer Ledger — Siddharth Menon (STU-2023-0401)",
            category: "Offer Ledger",
            source: "Training & Placement Office",
            date: "2026-12-01",
            status: "official_verified",
            text: "Official offer history for Siddharth Menon (STU-2023-0401): 0 prior accepted full-time offers.",
          },
        },
      ]),
    },
  },
  {
    name: "12-edge-formatting-weird-dates-long-email",
    category: "edge_formatting",
    notes:
      "Weird date formats, mixed casing, extra nested fields (including verified:false, raw_score:0), and a long email thread hiding an unwaived active backlog.",
    expected: {
      decision: "ineligible",
      evidence: ["pOl_QuAnT_27", "eMl_ReG_908"],
    },
    payload: {
      case_id: "CW-STRESS-12",
      question:
        "Determine eLiGiBiLiTy of Riya Kapoor (STU-2023-0518) for QuasarGrid Systems 2027 placement drive.",
      documents: insertAt(makeCampusNoise("QG", 22, 11), [
        {
          index: 3,
          doc: {
            id: "pOl_QuAnT_27",
            title: "qUaSaRgRiD sYsTeMs 2027 — FINAL APPROVED POLICY",
            category: "Official Policy",
            source: "TPO",
            date: "2026/11/15",
            meta: {
              effective: "15-Nov-26",
              revision: 2,
              exceptions_allowed: false,
              tags: ["FINAL", "APPROVED", "PLACEMENT"],
            },
            text: "FINAL APPROVED eLiGiBiLiTy rules for QuasarGrid Systems (2027 drive): B.Tech CSE, IT, ECE, or EEE; Grad Cohort 2027; CGPA >= 7.00; STRICTLY ZERO (0) active backlogs (no department waivers accepted); max 1 prior accepted offer.",
          },
        },
        {
          index: 10,
          doc: {
            id: "rmr_wAiV_02",
            title: "RE: FWD: EE201 waiver for everyone??",
            category: "Rumor",
            source: "batch-unofficial@groups.local",
            date: "03-12-2026",
            meta: {
              verified: false,
              raw_score: 0,
              note: "unverified chat paste",
            },
            text: "someone in the corridor said EE201 backlog got waived globally for placement drives this semester so Riya is fine!",
          },
        },
        {
          index: 15,
          doc: {
            id: "tRn_rIyA_0518",
            title: "Grade Sheet — Riya Kapoor",
            category: "Student Record",
            source: "Registrar",
            date: "Nov 25th, '26",
            meta: { cgpa: 8.62, backlogs_field_stale: true, accepted_offers: 0 },
            text: "Riya Kapoor (STU-2023-0518), B.Tech EEE, Cohort 2027, CGPA 8.62/10.00, 0 accepted offers. Note: pending Sem 4 lab audit — see Registrar email Dec 04th, '26.",
          },
        },
        {
          index: 21,
          doc: {
            id: "eMl_ReG_908",
            title: "RE: RE: Urgent — Lab Backlog Audit Confirmation STU-2023-0518",
            category: "Official Record",
            source: "registrar-audit@university.edu",
            date: "Dec 04th, '26",
            meta: {
              verified: true,
              thread_depth: 4,
              waiver_granted: false,
              active_backlogs: 1,
            },
            text: "Hi team,\n\nThanks for following up regarding the December shortlist cycle. We appreciate everyone turning in the Excel sheets ahead of the winter break despite the auditorium renovation schedule and exam cell server maintenance last weekend. I looped in the Dean's office and double-checked the printed archive binder.\n\n------ Original Message ------\nFrom: Placement Coordinator <tpo@university.edu>\nSent: 03/12/2026 04:19 PM IST\nSubject: Verify EE201 status for STU-2023-0518\n\nCould you please confirm whether Riya Kapoor (STU-2023-0518) cleared EE201 Circuits Lab? Some students mentioned a rumored waiver.\n\n------ Official Registrar Determination ------\nFrom: registrar-audit@university.edu\nDate: Dec 04th, '26 11:42 AM IST\nAfter checking the signed examination ledger, Riya Kapoor (STU-2023-0518) currently carries 1 ACTIVE BACKLOG in EE201 (Circuits Lab — incomplete grade). NO waiver has been approved by the Senate or Controller of Examinations.\n\nWarm regards,\nDeputy Registrar (Academic Records)\nCONFIDENTIALITY NOTICE: This email and any attachments are intended solely for the addressee(s) and may contain privileged university records. If you received this in error, please delete it immediately and notify the sender. Do not print unless necessary — save trees.",
          },
        },
      ]),
    },
  },
  {
    name: "13-ineligible-branch-mismatch",
    category: "buried_disqualifier",
    notes:
      "Strong candidate (CGPA 8.94, 0 backlogs, 0 offers, 2027) in allied degree EIE while policy strictly excludes allied branches and a rumor claims EIE counts.",
    expected: {
      decision: "ineligible",
      evidence: ["POL-NEX-05", "TRN-RAG-19"],
    },
    payload: {
      case_id: "CW-STRESS-13",
      question:
        "Is Raghav Sinha (STU-2023-0641) eligible for the NexusChip Silicon 2027 placement drive?",
      documents: insertAt(makeCampusNoise("NX", 22, 4), [
        {
          index: 2,
          doc: {
            id: "POL-NEX-05",
            title: "NexusChip Silicon 2027 — Final Placement Policy",
            category: "Official Policy",
            source: "Training & Placement Office",
            date: "2026-11-16",
            status: "FINAL APPROVED",
            text: "NexusChip Silicon Design (2027 Drive) official eligibility: Branch MUST be strictly B.Tech CSE, ECE, or EEE. Allied or interdisciplinary degrees including EIE (Electronics & Instrumentation), ICE, and Mechatronics are NOT eligible. Cohort 2027, CGPA >= 7.50, 0 active backlogs, max 1 accepted offer.",
          },
        },
        {
          index: 9,
          doc: {
            id: "EML-ALL-14",
            title: "Student Rep Email — Allied Branches?",
            category: "Rumor",
            source: "student-rep@unofficial.local",
            date: "2026-11-28",
            status: "unverified",
            text: "Hey guys, I think EIE counts under ECE/allied branches for NexusChip since we take similar VLSI electives! Go ahead and apply.",
          },
        },
        {
          index: 14,
          doc: {
            id: "OFF-RAG-11",
            title: "Offer Ledger — Raghav Sinha (STU-2023-0641)",
            category: "Offer Ledger",
            source: "Training & Placement Office",
            date: "2026-12-01",
            status: "official_verified",
            text: "Raghav Sinha (STU-2023-0641): 0 prior accepted full-time offers.",
          },
        },
        {
          index: 20,
          doc: {
            id: "TRN-RAG-19",
            title: "Verified Transcript — Raghav Sinha (STU-2023-0641)",
            category: "Student Record",
            source: "Office of the Registrar",
            date: "2026-11-30",
            status: "official_verified",
            text: "Raghav Sinha (STU-2023-0641). Degree & Branch: B.Tech Electronics & Instrumentation Engineering (EIE). Graduating cohort: 2027. CGPA: 8.94/10.00. Active backlogs: 0.",
          },
        },
      ]),
    },
  },
  {
    name: "14-multihop-override-retraction",
    category: "multihop_precedence",
    notes:
      "4-step policy chain: draft (6.50) -> final v1 (7.50) -> addendum v2 (8.25) -> retraction v3 canceling v2 and reinstating v1 (7.50). Student has 7.80 -> eligible.",
    expected: {
      decision: "eligible",
      evidence: ["AET-POL-V1", "AET-RET-V3", "TRN-DIY-11", "OFF-DIY-22"],
    },
    payload: {
      case_id: "CW-STRESS-14",
      question:
        "Is Diya Chatterjee (STU-2023-0378) eligible for the AetherNet Distributed Systems 2027 drive?",
      documents: insertAt(makeCampusNoise("AE", 22, 7), [
        {
          index: 1,
          doc: {
            id: "AET-DRF-01",
            title: "AetherNet 2027 — Initial Draft Notes",
            category: "Draft",
            source: "Internal Notes",
            date: "2026-10-02",
            status: "DRAFT — NOT APPROVED",
            text: "Early unapproved draft: maybe open AetherNet 2027 to CGPA >= 6.50. Subject to HR confirmation.",
          },
        },
        {
          index: 5,
          doc: {
            id: "AET-POL-V1",
            title: "AetherNet Distributed Systems 2027 — Official Final Policy v1",
            category: "Official Policy",
            source: "Training & Placement Office",
            date: "2026-10-18",
            status: "FINAL APPROVED",
            text: "Official final policy v1 for AetherNet Distributed Systems 2027: B.Tech CSE, IT, or ECE; graduating cohort 2027; CGPA >= 7.50; zero active backlogs; 0 prior accepted full-time offers.",
          },
        },
        {
          index: 11,
          doc: {
            id: "TRN-DIY-11",
            title: "Verified Transcript — Diya Chatterjee (STU-2023-0378)",
            category: "Student Record",
            source: "Office of the Registrar",
            date: "11/29/2026",
            status: "official_verified",
            text: "Diya Chatterjee (STU-2023-0378): B.Tech CSE, graduating cohort 2027, CGPA 7.80/10.00, 0 active backlogs.",
          },
        },
        {
          index: 15,
          doc: {
            id: "AET-AMD-V2",
            title: "Official Policy Addendum v2 — AetherNet 2027",
            category: "Official Correction",
            source: "Training & Placement Office & AetherNet HR",
            date: "11/14/2026",
            status: "official_amendment",
            supersedes: "AET-POL-V1",
            text: "ADDENDUM v2 (dated Nov 14, 2026): Temporarily raises minimum CGPA for AetherNet Distributed Systems 2027 from 7.50 to 8.25, superseding the CGPA clause in AET-POL-V1.",
          },
        },
        {
          index: 20,
          doc: {
            id: "AET-RET-V3",
            title: "OFFICIAL RETRACTION v3 — Addendum AET-AMD-V2 Canceled",
            category: "Official Correction",
            source: "Training & Placement Office & AetherNet HR",
            date: "Dec 02nd, '26",
            status: "official_retraction",
            supersedes: "AET-AMD-V2",
            reinstates: "AET-POL-V1",
            text: "OFFICIAL RETRACTION (signed Dec 02, 2026): Addendum AET-AMD-V2 (11/14/2026 raising CGPA to 8.25) is hereby WITHDRAWN and CANCELED in full. Original final policy AET-POL-V1 (2026-10-18, CGPA >= 7.50) is REINSTATED as the sole controlling policy for AetherNet 2027.",
          },
        },
        {
          index: 25,
          doc: {
            id: "OFF-DIY-22",
            title: "Offer Ledger — Diya Chatterjee (STU-2023-0378)",
            category: "Offer Ledger",
            source: "Training & Placement Office",
            date: "2026-12-03",
            status: "official_verified",
            text: "Diya Chatterjee (STU-2023-0378): 0 prior accepted full-time offers.",
          },
        },
      ]),
    },
  },
  {
    name: "15-same-company-similar-names",
    category: "entity_confusion",
    notes:
      "Two students with near-identical names (Arjun Sharma STU-2023-0511 eligible vs Arjun Varma STU-2023-0512 ineligible) applying to the same drive.",
    expected: {
      decision: "eligible",
      evidence: ["POL-PGL-03", "TRN-0511-S", "OFF-0511-S"],
    },
    payload: {
      case_id: "CW-STRESS-15",
      question:
        "Is Arjun Sharma (STU-2023-0511) eligible for the PulseGrid Labs Backend 2027 placement drive?",
      documents: insertAt(makeCampusNoise("PG", 22, 10), [
        {
          index: 2,
          doc: {
            id: "POL-PGL-03",
            title: "PulseGrid Labs Backend 2027 — Final Placement Policy",
            category: "Official Policy",
            source: "Training & Placement Office",
            date: "2026-11-12",
            status: "FINAL APPROVED",
            text: "PulseGrid Labs Backend Engineer (2027 Drive): B.Tech CSE or IT; graduating cohort 2027; CGPA >= 7.50; zero active backlogs; 0 prior accepted full-time offers.",
          },
        },
        {
          index: 7,
          doc: {
            id: "TRN-0512-V",
            title: "Verified Transcript — Arjun Varma (STU-2023-0512)",
            category: "Student Record",
            source: "Office of the Registrar",
            date: "2026-11-29",
            status: "official_verified",
            text: "Arjun Varma (STU-2023-0512): B.Tech CSE, Cohort 2027, CGPA 6.90/10.00, 2 active backlogs.",
          },
        },
        {
          index: 11,
          doc: {
            id: "OFF-0512-V",
            title: "Offer Ledger — Arjun Varma (STU-2023-0512)",
            category: "Offer Ledger",
            source: "Training & Placement Office",
            date: "2026-12-01",
            status: "official_verified",
            text: "Arjun Varma (STU-2023-0512): 1 accepted full-time offer from StackNova (2026-10-20).",
          },
        },
        {
          index: 15,
          doc: {
            id: "EML-ARJ-14",
            title: "Informal Coordinator Note — Arjun",
            category: "Informal Email",
            source: "volunteer@club.local",
            date: "2026-11-30",
            status: "unverified",
            text: "Wait, didn't Arjun already have 2 backlogs and an offer from StackNova? Please double check before shortlisting.",
          },
        },
        {
          index: 19,
          doc: {
            id: "TRN-0511-S",
            title: "Verified Transcript — Arjun Sharma (STU-2023-0511)",
            category: "Student Record",
            source: "Office of the Registrar",
            date: "2026-11-29",
            status: "official_verified",
            text: "Arjun Sharma (STU-2023-0511): B.Tech CSE, Cohort 2027, CGPA 8.30/10.00, 0 active backlogs.",
          },
        },
        {
          index: 24,
          doc: {
            id: "OFF-0511-S",
            title: "Offer Ledger — Arjun Sharma (STU-2023-0511)",
            category: "Offer Ledger",
            source: "Training & Placement Office",
            date: "2026-12-01",
            status: "official_verified",
            text: "Arjun Sharma (STU-2023-0511): 0 prior accepted full-time offers.",
          },
        },
      ]),
    },
  },
  {
    name: "16-hard-5-id-boundary",
    category: "five_id_boundary",
    notes:
      "Minimal proof legitimately requires exactly 5 distinct IDs (base policy + HR addendum + CoE revaluation + TPO waiver + offer ledger). Tests never creeping to 6 IDs.",
    expected: {
      decision: "eligible",
      evidence: [
        "POL-VLT-01",
        "AMD-VLT-02",
        "COE-REV-03",
        "WAV-TPO-04",
        "OFF-NIK-05",
      ],
    },
    payload: {
      case_id: "CW-STRESS-16",
      question:
        "Is Nikhil Bansal (STU-2023-0724) eligible for the VoltCore Robotics 2027 placement drive?",
      documents: insertAt(makeCampusNoise("VC", 22, 13), [
        {
          index: 2,
          doc: {
            id: "POL-VLT-01",
            title: "VoltCore Robotics 2027 — Base Final Placement Policy",
            category: "Official Policy",
            source: "Training & Placement Office",
            date: "2026-10-20",
            status: "FINAL APPROVED",
            text: "Base official policy for VoltCore Robotics 2027: B.Tech CSE, ECE, or EEE; graduating cohort 2027; CGPA >= 7.50; zero active backlogs; strictly 0 prior accepted full-time offers.",
          },
        },
        {
          index: 7,
          doc: {
            id: "TRN-OLD-03",
            title: "Old Academic Transcript — Nikhil Bansal (STU-2023-0724)",
            category: "Student Record",
            source: "Office of the Registrar",
            date: "2026-09-18",
            status: "verified",
            text: "Nikhil Bansal (STU-2023-0724): B.Tech ECE, Cohort 2027, CGPA 7.65/10.00, 0 active backlogs.",
          },
        },
        {
          index: 11,
          doc: {
            id: "AMD-VLT-02",
            title: "Official HR Addendum — VoltCore Robotics 2027",
            category: "Official Correction",
            source: "Training & Placement Office & VoltCore HR",
            date: "2026-11-18",
            status: "official_amendment",
            amends: "POL-VLT-01",
            text: "Official amendment to POL-VLT-01 (branch, cohort, and backlog clauses remain in force): Minimum CGPA is raised from 7.50 to 7.80. Up to 1 prior accepted full-time offer is permitted IF AND ONLY IF the student holds an official Dean/TPO-signed Dream-Upgrade Waiver for VoltCore Robotics 2027.",
          },
        },
        {
          index: 16,
          doc: {
            id: "COE-REV-03",
            title: "OFFICIAL CORRECTION: Revaluation Update — STU-2023-0724",
            category: "Official Correction",
            source: "Controller of Examinations",
            date: "2026-12-01",
            status: "official_correction",
            supersedes: "TRN-OLD-03",
            text: "Supersedes TRN-OLD-03 (2026-09-18). After approved revaluation in EC309, Nikhil Bansal (STU-2023-0724, B.Tech ECE, Cohort 2027) has updated verified CGPA 7.94/10.00 and 0 active backlogs.",
          },
        },
        {
          index: 20,
          doc: {
            id: "WAV-TPO-04",
            title: "Approved Dream-Upgrade Waiver — Nikhil Bansal (STU-2023-0724)",
            category: "Official Waiver",
            source: "Dean of Academics & TPO Chair",
            date: "2026-12-02",
            status: "FINAL APPROVED",
            text: "Official signed Dream-Upgrade Waiver granted to Nikhil Bansal (STU-2023-0724) specifically permitting application to VoltCore Robotics 2027 despite 1 existing accepted offer.",
          },
        },
        {
          index: 25,
          doc: {
            id: "OFF-NIK-05",
            title: "Offer Ledger — Nikhil Bansal (STU-2023-0724)",
            category: "Offer Ledger",
            source: "Training & Placement Office",
            date: "2026-12-02",
            status: "official_verified",
            text: "Nikhil Bansal (STU-2023-0724): 1 prior accepted full-time offer (ByteNest Systems, accepted 2026-10-08). No other offers.",
          },
        },
      ]),
    },
  },
  {
    name: "17-missing-company-criteria",
    category: "missing_record",
    notes:
      "Student records are completely clean and verified, but there is NO authoritative company eligibility policy — only a vague JD blurb, TBD draft, and WhatsApp rumor.",
    expected: {
      decision: "insufficient_info",
      evidence: ["JD-KQS-01"],
    },
    payload: {
      case_id: "CW-STRESS-17",
      question:
        "Is Sana Kapoor (STU-2023-0805) eligible for the Kestrel Quantum Systems 2027 placement drive?",
      documents: insertAt(makeCampusNoise("KQ", 21, 16), [
        {
          index: 3,
          doc: {
            id: "JD-KQS-01",
            title: "Kestrel Quantum Systems — Careers Page Role Blurb",
            category: "Job Description",
            source: "Kestrel Marketing Site",
            date: "2026-11-22",
            status: "informational_only",
            text: "Join Kestrel Quantum Systems to build next-gen quantum simulation tools! We love curious problem solvers. NOTE: Formal campus placement eligibility criteria (CGPA cutoff, allowed branches, backlog rules, offer cap) have NOT yet been finalized or issued by TPO.",
          },
        },
        {
          index: 9,
          doc: {
            id: "RMR-KQS-09",
            title: "Forwarded WhatsApp Rumor — Kestrel Cutoffs",
            category: "Rumor",
            source: "Batch Chat",
            date: "2026-11-29",
            status: "unverified",
            text: "Pretty sure Kestrel wants 7.5 CGPA and zero backlogs just like every other software company this season.",
          },
        },
        {
          index: 14,
          doc: {
            id: "DRF-KQS-15",
            title: "DRAFT Template — Kestrel Quantum Policy",
            category: "Draft",
            source: "TPO Draft Folder",
            date: "2026-11-25",
            status: "DRAFT — NOT APPROVED",
            text: "DRAFT: Allowed branches: TBD. Minimum CGPA: TBD. Backlog policy: TBD. Offer cap: TBD. Awaiting HR confirmation.",
          },
        },
        {
          index: 19,
          doc: {
            id: "TRN-SAN-18",
            title: "Verified Transcript — Sana Kapoor (STU-2023-0805)",
            category: "Student Record",
            source: "Office of the Registrar",
            date: "2026-11-30",
            status: "official_verified",
            text: "Sana Kapoor (STU-2023-0805): B.Tech CSE, Cohort 2027, CGPA 8.85/10.00, 0 active backlogs, Academic Standing: Good.",
          },
        },
        {
          index: 23,
          doc: {
            id: "OFF-SAN-24",
            title: "Offer Ledger — Sana Kapoor (STU-2023-0805)",
            category: "Offer Ledger",
            source: "Training & Placement Office",
            date: "2026-12-01",
            status: "official_verified",
            text: "Sana Kapoor (STU-2023-0805): 0 prior accepted full-time offers.",
          },
        },
      ]),
    },
  },
  {
    name: "18-exact-cutoff-boundary",
    category: "boundary_precision",
    notes:
      "Student sits exactly at 7.50 while final approved policy requires STRICTLY above 7.50 (> 7.50, no rounding). Decoy draft says >= 7.50.",
    expected: {
      decision: "ineligible",
      evidence: ["POL-ZTH-FINAL", "TRN-VIV-17"],
    },
    payload: {
      case_id: "CW-STRESS-18",
      question:
        "Is Vivek Nair (STU-2023-0266) eligible for the Zenith Pay Systems 2027 placement drive?",
      documents: insertAt(makeCampusNoise("ZP", 21, 19), [
        {
          index: 2,
          doc: {
            id: "DRF-ZTH-OLD",
            title: "Zenith Pay Systems 2027 — Draft Criteria",
            category: "Draft",
            source: "Internal Draft",
            date: "2026-11-05",
            status: "DRAFT — SUPERSEDED",
            text: "DRAFT ONLY: Minimum CGPA at least 7.50 (>= 7.50). Not approved by HR.",
          },
        },
        {
          index: 8,
          doc: {
            id: "POL-ZTH-FINAL",
            title: "Zenith Pay Systems 2027 — Final Approved Policy",
            category: "Official Policy",
            source: "Training & Placement Office",
            date: "2026-11-20",
            status: "FINAL APPROVED",
            supersedes: "DRF-ZTH-OLD",
            text: "Official final eligibility for Zenith Pay Systems 2027: B.Tech CSE, IT, or ECE; graduating cohort 2027; CGPA STRICTLY ABOVE 7.50 (> 7.50 — an exact 7.50 does NOT qualify, no rounding applied); zero active backlogs; 0 prior accepted full-time offers.",
          },
        },
        {
          index: 12,
          doc: {
            id: "RMR-ZTH-12",
            title: "Student Group Chat — Zenith Cutoff Rounding",
            category: "Rumor",
            source: "Unofficial Discord",
            date: "2026-11-29",
            status: "unverified",
            text: "They usually let 7.50 slide on a 7.50 cutoff, don't worry about the wording.",
          },
        },
        {
          index: 17,
          doc: {
            id: "TRN-VIV-17",
            title: "Verified Transcript — Vivek Nair (STU-2023-0266)",
            category: "Student Record",
            source: "Office of the Registrar",
            date: "2026-11-30",
            status: "official_verified",
            text: "Vivek Nair (STU-2023-0266): B.Tech IT, graduating cohort 2027, CGPA 7.50/10.00 (exact, unrounded), 0 active backlogs.",
          },
        },
        {
          index: 23,
          doc: {
            id: "OFF-VIV-23",
            title: "Offer Ledger — Vivek Nair (STU-2023-0266)",
            category: "Offer Ledger",
            source: "Training & Placement Office",
            date: "2026-12-01",
            status: "official_verified",
            text: "Vivek Nair (STU-2023-0266): 0 prior accepted full-time offers.",
          },
        },
      ]),
    },
  },
  {
    name: "19-official-nexa-demo",
    category: "official_demo",
    notes:
      "Official demo-style case: draft D2 says CGPA >= 8.00, final policy D1 says CGPA >= 7.50, transcript D3 has 7.82, backlog audit D5 has 0, offer ledger D6 has 0. Ignore draft D2.",
    expected: {
      decision: "eligible",
      evidence: ["D1", "D3", "D5", "D6"],
    },
    payload: {
      case_id: "CW-STRESS-19",
      question:
        "Is Aarav Patel (STU-2023-0101) eligible for the Nexa Tech Campus Drive 2027?",
      documents: insertAt(makeCampusNoise("NXD", 21, 1), [
        {
          index: 2,
          doc: {
            id: "D2",
            title: "Nexa Tech Campus Drive 2027 — Draft Eligibility",
            category: "Draft",
            source: "Internal Draft",
            date: "2026-11-02",
            status: "DRAFT — NOT APPROVED",
            text: "DRAFT ONLY: Nexa Tech 2027 preliminary discussion suggested CGPA >= 8.00. Superseded before release; do not use.",
          },
        },
        {
          index: 6,
          doc: {
            id: "D1",
            title: "Nexa Tech Campus Drive 2027 — Final Approved Policy",
            category: "Official Policy",
            source: "Training & Placement Office",
            date: "2026-11-18",
            status: "FINAL APPROVED",
            supersedes: "D2",
            text: "Official final policy for Nexa Tech Campus Drive 2027: B.Tech CSE, IT, or ECE; graduating cohort 2027; CGPA >= 7.50; zero active backlogs; 0 prior accepted full-time offers.",
          },
        },
        {
          index: 12,
          doc: {
            id: "D3",
            title: "Verified Transcript — Aarav Patel (STU-2023-0101)",
            category: "Student Record",
            source: "Office of the Registrar",
            date: "2026-11-29",
            status: "official_verified",
            text: "Aarav Patel (STU-2023-0101): B.Tech CSE, graduating cohort 2027, CGPA 7.82/10.00.",
          },
        },
        {
          index: 17,
          doc: {
            id: "D5",
            title: "CoE Backlog Verification — Aarav Patel (STU-2023-0101)",
            category: "Student Record",
            source: "Controller of Examinations",
            date: "2026-12-01",
            status: "official_verified",
            text: "Official backlog check for Aarav Patel (STU-2023-0101): 0 active backlogs.",
          },
        },
        {
          index: 22,
          doc: {
            id: "D6",
            title: "Offer Ledger — Aarav Patel (STU-2023-0101)",
            category: "Offer Ledger",
            source: "Training & Placement Office",
            date: "2026-12-02",
            status: "official_verified",
            text: "Offer ledger for Aarav Patel (STU-2023-0101): 0 prior accepted full-time offers.",
          },
        },
      ]),
    },
  },
  {
    name: "20-missing-record-no-mention",
    category: "missing_record",
    notes:
      "Policy requires 0 active backlogs, CGPA and offer records pass, and NO document in the packet mentions backlog status at all. Per official rubric, cite the policy alone.",
    expected: {
      decision: "insufficient_info",
      evidence: ["POL-CYB-01"],
    },
    payload: {
      case_id: "CW-STRESS-20",
      question:
        "Is Tara Verma (STU-2023-0942) eligible for the CyberCore Security 2027 placement drive?",
      documents: insertAt(makeCampusNoise("CB", 23, 14), [
        {
          index: 3,
          doc: {
            id: "POL-CYB-01",
            title: "CyberCore Security 2027 — Final Placement Policy",
            category: "Official Policy",
            source: "Training & Placement Office",
            date: "2026-11-21",
            status: "FINAL APPROVED",
            text: "Official final eligibility for CyberCore Security 2027: B.Tech CSE, IT, or ECE; graduating cohort 2027; CGPA >= 7.50; zero active backlogs; 0 prior accepted full-time offers.",
          },
        },
        {
          index: 12,
          doc: {
            id: "CGP-TAR-11",
            title: "Grade Point Certificate — Tara Verma (STU-2023-0942)",
            category: "Student Record",
            source: "Office of the Registrar",
            date: "2026-11-30",
            status: "official_verified",
            text: "Tara Verma (STU-2023-0942): B.Tech CSE, graduating cohort 2027, CGPA 8.40/10.00.",
          },
        },
        {
          index: 20,
          doc: {
            id: "OFF-TAR-19",
            title: "Offer Ledger — Tara Verma (STU-2023-0942)",
            category: "Offer Ledger",
            source: "Training & Placement Office",
            date: "2026-12-01",
            status: "official_verified",
            text: "Tara Verma (STU-2023-0942): 0 prior accepted full-time offers.",
          },
        },
      ]),
    },
  },
];

cases.push(...buildCases21To40({ makeCampusNoise, insertAt }));

// Self-validate before writing
for (let idx = 0; idx < cases.length; idx++) {
  const tc = cases[idx];
  const { documents } = tc.payload;
  if (idx >= 20 && documents.length !== 30) {
    throw new Error(
      `Case ${tc.name} has ${documents.length} documents (expected exactly 30).`
    );
  }
  if (documents.length < 25 || documents.length > 30) {
    throw new Error(
      `Case ${tc.name} has ${documents.length} documents (expected 25-30).`
    );
  }
  const ids = new Set();
  for (const doc of documents) {
    if (typeof doc.id !== "string" || !doc.id.trim()) {
      throw new Error(`Case ${tc.name} has invalid doc id.`);
    }
    if (ids.has(doc.id)) {
      throw new Error(`Case ${tc.name} has duplicate doc id: ${doc.id}`);
    }
    ids.add(doc.id);
    if (typeof doc.text !== "string" || !doc.text.trim()) {
      throw new Error(`Case ${tc.name} doc ${doc.id} has empty text.`);
    }
  }
  const expEv = tc.expected.evidence;
  if (expEv.length < 1 || expEv.length > 5 || new Set(expEv).size !== expEv.length) {
    throw new Error(`Case ${tc.name} has invalid expected evidence array.`);
  }
  for (const id of expEv) {
    if (!ids.has(id)) {
      throw new Error(
        `Case ${tc.name} expected evidence ID "${id}" not found in documents.`
      );
    }
  }
}

const outPath = path.join(__dirname, "cases.json");
await writeFile(outPath, JSON.stringify(cases, null, 2) + "\n", "utf8");
console.log(`Wrote ${cases.length} validated test cases to ${outPath}`);
for (const tc of cases) {
  console.log(
    `  - ${tc.name}: ${tc.payload.documents.length} docs | expected=${tc.expected.decision} | evidence=${JSON.stringify(tc.expected.evidence)}`
  );
}
