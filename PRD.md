# Open Source Project Hub
## Product Requirements Document (PRD)

**Product:** Open Source Project Hub  
**Working name:** OSS Hub  
**Version:** 1.0  
**Status:** Initial Product Specification  
**Product type:** Community-driven open-source discovery and contribution platform

---

# 1. Product Overview

## 1.1 What we're building

Open Source Project Hub is a platform that connects open-source projects with developers who want to contribute to them.

It provides a central directory where developers can discover projects, understand what they do, explore their technologies, find contribution opportunities and connect with the people maintaining them.

Project maintainers can submit their projects for consideration. Once reviewed and approved, their projects become discoverable on the platform.

The platform will also support organised contribution initiatives, including the initial **7 Days, 7 Projects** sprint, where selected projects are introduced to the community through repository walkthroughs, maintainer sessions and guided contribution activities.

The platform should eventually become a continuously growing ecosystem of projects, contributors, maintainers and open-source opportunities.

## 1.2 The problem

Finding open-source projects to contribute to can be unnecessarily difficult.

Developers often:
- Don't know which projects are actively looking for contributors.
- Struggle to find beginner-friendly issues.
- Don't know how to approach maintainers.
- Find repositories with poor documentation or unclear contribution processes.
- Have difficulty identifying projects that match their skills and interests.
- Discover opportunities too late or don't know where to look.

On the other side, maintainers often struggle to attract contributors, communicate contribution opportunities and onboard people into their projects.

The platform bridges this gap.

## 1.3 Product goals

1. Make it easier for developers to discover genuine open-source projects.
2. Help maintainers attract and onboard contributors.
3. Create a structured pathway from discovering a project to making a contribution.
4. Build a searchable directory of projects accepting contributors.
5. Organise community contribution sprints and project showcases.
6. Surface open-source opportunities, mentorships, grants and paid programmes.
7. Encourage long-term participation in open-source communities.

## 1.4 Target users

**Developers and contributors**
- Beginners exploring open source.
- Intermediate developers looking for meaningful projects.
- Experienced contributors seeking new projects.
- Developers preparing for programmes like GSoC and LFX Mentorship.

**Project maintainers**
- Independent developers.
- Open-source organisations.
- Startup engineering teams with public repositories.
- Maintainers looking for contributors.

**Community organisers**
- People reviewing project submissions.
- Project coordinators.
- Event and contribution sprint organisers.

---

# 2. Product Structure

The initial platform should contain the following public pages:

1. Landing page
2. Explore Projects page
3. Individual Project Details page
4. Submit a Project page
5. Opportunities page
6. About page

Administrative functionality:
7. Project Submission Management
8. Project Approval and Publishing
9. Basic Content Management

The first release does not need user accounts, complex contributor profiles, messaging or a full issue-tracking system.

The platform should link to GitHub for actual contribution activity.

---

# 3. Landing Page

The landing page is the primary entry point.

Its purpose is to communicate what the platform does, encourage developers to discover projects and encourage maintainers to submit their projects.

## 3.1 Navigation

A minimal navigation bar containing:

- Logo / OSS Hub
- Explore Projects
- Opportunities
- About
- Submit a Project

The primary navigation action should be **Submit a Project**.

Navigation should remain simple and responsive.

## 3.2 Hero Section

The hero should immediately communicate the purpose of the platform.

Suggested copy:

**Headline:**
Find your next open-source contribution.

**Supporting text:**
Discover projects looking for contributors, connect with maintainers and start working on software that matters.

**Primary CTA:** Explore Projects

**Secondary CTA:** Submit Your Project

Visual direction:
- Large, bold headline.
- Short supporting paragraph.
- A subtle visual representation of connected projects, contributors and repositories.
- Avoid generic stock photography.
- Consider a composition of project cards, GitHub-style contribution activity and small connecting lines.

The hero should feel like a software product, not a generic community organisation website.

## 3.3 Statistics Section

A compact section displaying platform activity.

Possible metrics:
- Projects listed.
- Projects accepting contributors.
- Contributors involved.
- Contributions made.

Important: Only display verified numbers.

For a new platform, use an introductory statement instead of fabricated statistics. Metrics should appear once actual data exists.

## 3.4 Featured Projects

Display selected projects in a responsive card layout.

Each card should contain:

- Project name.
- Short description.
- Project category.
- Technology tags.
- Contribution status.
- Difficulty level, if verified.
- Project logo or repository image, if available.

CTA: View Project.

Show approximately 3–6 featured projects, with a link to explore the full directory.

## 3.5 How It Works

A simple three-step explanation.

**01 — Discover**

Explore open-source projects across different technologies and categories.

**02 — Find Your Entry Point**

Understand what projects need, discover suitable issues and learn how to contribute.

**03 — Contribute**

Connect with maintainers, submit pull requests and become part of an open-source project.

## 3.6 Community Contribution Sprint

Promote upcoming and ongoing community initiatives.

Initial featured initiative:

**7 Days. 7 Projects. Real Contributions.**

Seven selected open-source projects will be introduced over seven days. Contributors will meet maintainers, explore repositories and work on real contribution opportunities.

CTA: Learn About the Sprint.

The sprint should be represented as an event or initiative, not as the entire identity of the platform.

## 3.7 Opportunities Preview

Showcase relevant open-source programmes and opportunities.

Examples:
- Google Summer of Code.
- Outreachy.
- LFX Mentorship.
- Open-source grants.
- Sponsorship programmes.
- Paid maintenance opportunities.

Each listing should contain the opportunity name, short description, eligibility information, deadline where verified and official application link.

Expired opportunities must not be presented as open.

## 3.8 Maintainer CTA

A dedicated section encouraging maintainers to list their projects.

Suggested copy:

**Building something in the open?**

Your project could be someone's first open-source contribution.

Introduce your project to developers looking to learn, collaborate and contribute.

CTA: Submit Your Project.

## 3.9 Footer

Include:
- Logo and short description.
- Explore Projects.
- Submit a Project.
- Opportunities.
- About.
- Community WhatsApp invitation.
- GitHub or other official community links.
- Privacy Policy.
- Contact information.

---

# 4. Explore Projects Page

This page is the central project directory.

It should allow visitors to browse and filter projects without needing an account.

## 4.1 Page Header

Headline:

**Explore Open Source Projects**

Supporting text:

Discover projects, explore technologies and find somewhere to make your next contribution.

Include a search field.

Placeholder:
Search projects, technologies or categories...

## 4.2 Filters

Provide filters for:

**Technology**
- Go
- Python
- JavaScript
- TypeScript
- Java
- Rust
- C#
- C/C++
- Other

Technology values should come from actual project metadata rather than being permanently restricted to this list.

**Category**
- Developer Tools
- Infrastructure and DevOps
- Web Development
- Mobile Development
- AI and Machine Learning
- Blockchain and Web3
- Data and Analytics
- Security
- Education
- Other

**Difficulty**
- Beginner
- Intermediate
- Advanced
- All levels

Difficulty should be based on maintainer-provided information or reviewed contribution issues.

**Contribution Status**
- Actively accepting contributors
- Limited availability
- Not currently accepting contributors

**Contribution Type**
- Code
- Documentation
- Testing
- Design
- Research
- Community and developer relations

Include a clear filters reset action.

## 4.3 Project Cards

Each project card should contain:

- Project name and optional logo.
- Short description.
- Primary technology tags.
- Project category.
- Contribution status.
- Difficulty level.
- Number of open contribution issues, only if retrieved reliably.
- View Project action.

Cards should have a clean and consistent layout.

Do not overload cards with too much information.

## 4.4 Empty States

If no projects match a search:

"No projects found. Try changing your filters or explore all projects."

If the directory has no published projects:

"We're getting things ready. Project submissions are open, and new projects will appear here soon."

CTA: Submit a Project.

---

# 5. Individual Project Details Page

Every approved project should have its own public page.

The page should provide enough information for a developer to decide whether to contribute.

## 5.1 Project Header

Display:
- Project name.
- Project description.
- Maintainer or organisation.
- Category.
- Technology tags.
- Contribution status.
- GitHub repository link.
- Official website, if available.

Primary CTA: View Repository.

Secondary CTA: View Contribution Guidelines.

## 5.2 About the Project

A longer project description explaining:
- The problem it solves.
- Its intended users.
- Its core functionality.
- Why the project exists.

## 5.3 Technical Overview

Display:
- Programming languages.
- Frameworks and libraries.
- Architecture or technical overview, if provided.
- Development requirements.
- Repository documentation.

## 5.4 Contribution Opportunities

This is one of the most important sections.

Show available ways to contribute.

Each contribution opportunity may contain:
- Issue title.
- GitHub issue URL.
- Difficulty.
- Required skills.
- Contribution type.
- Short description.

Where possible, link directly to GitHub issues carrying relevant labels such as `good first issue`, `help wanted` and `documentation`.

Do not automatically assume an issue is beginner-friendly simply because its title says so.

If live issue synchronisation is unavailable, maintainers can submit curated issue links manually.

## 5.5 Getting Started

Display:
- Repository setup instructions.
- Contribution guidelines.
- Development documentation.
- Testing instructions.
- Pull request process.

The platform should not duplicate an entire repository's documentation. It should point contributors towards the authoritative project documentation.

## 5.6 Maintainer Information

Display:
- Maintainer name or organisation.
- GitHub profile.
- Official contact or community channel.
- Whether maintainers are available to support contributors.

Do not publish personal email addresses without explicit permission.

## 5.7 Related Projects

Show other projects using similar technologies or belonging to the same category.

---

# 6. Submit a Project Page

This page is for project owners, maintainers and authorised representatives who want their open-source projects listed.

It should explain the review process before displaying the submission form.

## 6.1 Page Header

Headline:

**Bring Your Project to the Community.**

Supporting text:

Have an open-source project looking for contributors? Submit it to the hub and connect with developers interested in working on real projects.

CTA: Submit Your Project.

## 6.2 Before You Submit

Explain the basic requirements:

- The project should have a public source-code repository.
- It should use an OSI-approved open-source licence.
- The repository should have a useful README.
- The project should have clear setup instructions or documentation.
- The maintainer should be willing to receive and support contributors.
- Contribution opportunities should be available or reasonably identifiable.

A project does not need to be large, popular or backed by an organisation.

The review process exists to ensure that listed projects are accessible and genuinely suitable for contributors.

## 6.3 Submission Form

The form should be divided into logical sections rather than displaying every field in one long, intimidating block.

### Section A: Project Information

**Project Name**
- Required.
- Text input.

**Short Description**
- Required.
- Textarea.
- Maximum 300 characters.

**Full Project Description**
- Required.
- Textarea.
- Explain what the project does, the problem it solves and its intended users.

**GitHub Repository URL**
- Required.
- URL input.
- Validate that it points to a public repository.

**Project Website**
- Optional.
- URL input.

**Project Logo**
- Optional.
- Image upload.
- PNG, JPG, SVG or WebP.
- Set a reasonable file-size limit.

**Project Category**
- Required.
- Select from the platform's categories.

### Section B: Technical Information

**Primary Programming Languages**
- Required.
- Multi-select.

**Frameworks and Technologies**
- Optional.
- Multi-select or tag input.

**Project Stage**
- Required.
- Options:
  - Early development.
  - Active development.
  - Production-ready.
  - Maintenance mode.

**What kind of contributions are you looking for?**
- Required.
- Multi-select:
  - Backend development.
  - Frontend development.
  - Mobile development.
  - DevOps and infrastructure.
  - Testing and QA.
  - Documentation.
  - UI/UX design.
  - Research.
  - Other.

### Section C: Contribution Opportunities

**What would contributors work on?**
- Required.
- Textarea.
- Ask maintainers to describe current needs and potential tasks.

**Do you have beginner-friendly issues?**
- Required.
- Yes / No / Not sure.

**Links to selected issues**
- Optional.
- Repeatable URL field.
- Encourage maintainers to provide a few relevant issues.

**Contribution Guidelines**
- Required.
- URL input.
- Link to CONTRIBUTING.md or equivalent documentation.

**Development Setup Instructions**
- Required.
- URL input.
- Link to installation and development instructions.

**Project Documentation**
- Optional.
- URL input.

### Section D: Maintainer Information

**Your Name**
- Required.

**GitHub Username**
- Required.

**Email Address**
- Required.
- Used for application communication.

**Your Role**
- Required.
- Options:
  - Project owner.
  - Maintainer.
  - Organisation representative.
  - Authorised contributor submitting on behalf of the project.

**Are you authorised to submit this project?**
- Required.
- Yes / No.

**Can you support contributors who join through the hub?**
- Required.
- Yes / No / Depends on availability.

**Are you available for a project walkthrough or community session?**
- Required.
- Yes / No / Possibly.

### Section E: Final Confirmation

Required checkboxes:

- I confirm that this project is open source and that I am authorised to submit it.
- I confirm that the information provided is accurate.
- I understand that submissions are reviewed before publication.
- I agree that the project information may be displayed publicly if approved.

Include a link to the Privacy Policy.

Submit button: **Submit Project for Review**.

## 6.4 Submission Success State

After successful submission, display:

**Your project has been submitted!**

Thank you for bringing your project to the Open Source Project Hub.

Our team will review the submission and contact you using the email address provided.

Submission status: Pending Review.

Do not imply that submission guarantees acceptance.

---

# 7. Project Review and Approval

All project submissions should go through moderation before appearing publicly.

## 7.1 Submission Statuses

Each submission should have one of the following statuses:

- Pending Review.
- Under Review.
- Needs More Information.
- Approved.
- Rejected.
- Published.
- Unlisted.

## 7.2 Review Checklist

Reviewers should verify:

1. The repository is public and accessible.
2. The project has an OSI-approved licence.
3. The project has a clear description.
4. The repository has usable documentation.
5. Setup instructions are available.
6. Contribution guidelines exist or can be established.
7. There are genuine contribution opportunities.
8. Maintainer contact details are valid.
9. The maintainer is willing to engage with contributors.
10. The project is not malicious, deceptive or otherwise unsuitable.

Approval should not be based solely on popularity, GitHub stars or the maintainer's reputation.

## 7.3 Reviewer Actions

Administrators should be able to:

- View all submissions.
- Open a submission's full details.
- Change its status.
- Add internal reviewer notes.
- Request additional information.
- Approve or reject a submission.
- Publish an approved project.
- Unlist a project later.

## 7.4 Maintainer Notifications

Send email notifications when:

- A submission is received.
- Additional information is requested.
- A project is approved.
- A project is rejected.

For the MVP, email notifications can be simple and transactional.

---

# 8. Opportunities Page

This page should centralise open-source opportunities.

It is separate from the project directory.

Opportunity categories:

- Mentorship programmes.
- Paid open-source programmes.
- Grants.
- Sponsorships.
- Bounties.
- Fellowships.
- Open-source internships.
- Events and contribution initiatives.

Each opportunity should contain:

- Name.
- Organisation.
- Description.
- Opportunity category.
- Eligibility.
- Compensation or stipend information, where applicable.
- Application deadline.
- Official application link.
- Status: Upcoming, Open, Closed or Ongoing.

Only verified information should be published.

Expired opportunities should automatically be marked closed when the deadline passes, where possible.

The MVP can use administrator-managed opportunity entries rather than automated aggregation.

---

# 9. Contribution Sprint Management

The platform should support the initial seven-day contribution sprint.

## 9.1 Sprint Overview Page

Display:
- Sprint title.
- Description.
- Dates.
- Participating projects.
- Daily schedule.
- Maintainer information.
- Participation instructions.

## 9.2 Daily Project Features

Each day should feature one selected project.

The daily feature should contain:
- Project introduction.
- Maintainer introduction.
- Repository walkthrough information.
- Contribution opportunities.
- Session time and meeting link, where applicable.
- Instructions for getting started.

## 9.3 After the Sprint

Projects should remain in the directory.

Contributors should be encouraged to continue working on them after the sprint ends.

The sprint must not be treated as the only way to access listed projects.

---

# 10. Visual Identity and Design System

## 10.1 Overall Design Direction

The platform should feel like a modern engineering ecosystem.

The visual identity should communicate:
- Open collaboration.
- Technical credibility.
- Accessibility.
- Community.
- Practical engineering.
- Momentum.

Avoid the appearance of a generic startup landing page or a corporate recruitment portal.

The design should be clean, editorial, technical and community-oriented.

Use strong typography, clear hierarchy, generous whitespace, subtle borders and purposeful visual elements.

## 10.2 Colour Palette

Primary direction: near-black, off-white and electric lime.

### Core Colours

**Background:** `#FAFAF8`

**Primary Text:** `#171717`

**Secondary Text:** `#737373`

**Primary Accent:** `#B8F34A`

**Dark Surface:** `#171717`

**Border:** `#E5E5E5`

**Muted Surface:** `#F1F1ED`

### Semantic Colours

**Success:** `#16803D`

**Warning:** `#B7791F`

**Error:** `#DC2626`

**Information:** `#2563EB`

Use the lime accent selectively for primary actions, selected states, highlights and small decorative elements.

Do not turn every element green.

### Dark Mode

Dark mode may be supported later.

The initial experience should prioritise a polished light theme with a near-black navigation or footer where appropriate.

## 10.3 Typography

Recommended font combination:

**Primary font: Geist**

Use for headings, navigation, buttons and body text.

**Monospace font: Geist Mono**

Use for technology tags, repository metadata, issue references, code-related labels and technical details.

Typography should feel modern and technical without becoming difficult to read.

Suggested hierarchy:

- Hero heading: 56–72px desktop.
- Page heading: 40–48px.
- Section heading: 28–36px.
- Card heading: 18–22px.
- Body: 15–17px.
- Supporting metadata: 12–14px.

Use responsive typography on mobile.

## 10.4 Layout

- Maximum content width: approximately 1200px.
- Generous horizontal spacing.
- Consistent section spacing.
- Twelve-column desktop grid where appropriate.
- Two-column project cards on desktop.
- Single-column project cards on mobile.
- Rounded corners should be restrained, approximately 8–14px.
- Use subtle borders instead of excessive shadows.

## 10.5 Components

Build reusable components for:

- Navigation.
- Footer.
- Buttons.
- Project cards.
- Technology tags.
- Status badges.
- Search inputs.
- Filter controls.
- Form fields.
- Select inputs.
- Submission status indicators.
- Opportunity cards.
- Empty states.
- Confirmation dialogs.

## 10.6 Visual Elements

Use:
- GitHub-inspired repository metadata.
- Simple line illustrations.
- Abstract network diagrams.
- Contribution activity representations.
- Subtle grid patterns.
- Small technical labels and identifiers.

Avoid:
- Neon gradients.
- Cyberpunk aesthetics.
- Excessive glowing effects.
- Random stock images of people coding.
- Overly animated interfaces.
- Decorative visuals that compete with the content.

The platform should look credible to experienced engineers while remaining welcoming to beginners.

---

# 11. User Experience Requirements

## 11.1 Responsive Design

The platform must work across:
- Desktop.
- Tablet.
- Mobile.

Mobile is especially important because many community members will access the hub through WhatsApp links.

Forms must be easy to complete on mobile devices.

## 11.2 Accessibility

- Proper semantic HTML.
- Keyboard-accessible navigation.
- Visible focus states.
- Sufficient colour contrast.
- Labels for every form field.
- Accessible validation errors.
- Alt text for meaningful images.

## 11.3 Performance

- Fast initial page load.
- Optimised images.
- Minimal unnecessary JavaScript.
- Avoid heavy animations.
- Use pagination or incremental loading if the project directory grows.

## 11.4 SEO and Sharing

Every published project should have:
- A unique page URL.
- A meaningful page title.
- Meta description.
- Open Graph image or suitable fallback.
- Social sharing preview.

Project pages should be easy to share in WhatsApp, LinkedIn and other platforms.

---

# 12. Technical and Implementation Requirements

The platform should be built with a maintainable, modern web stack.

Suggested stack:

- Frontend: React + TypeScript.
- Build tool: Vite.
- Styling: Tailwind CSS.
- Components: accessible reusable component system.
- Backend/database: Supabase or an equivalent managed backend.
- Form validation: Zod.
- Email: Resend or equivalent.
- Deployment: Vercel, Cloudflare Pages or equivalent.

The final stack can be adjusted based on implementation preferences.

## 12.1 Data Model

### Projects

- id
- slug
- name
- short_description
- full_description
- repository_url
- website_url
- logo_url
- category
- languages
- technologies
- project_stage
- contribution_types
- contribution_status
- difficulty
- contribution_guidelines_url
- setup_guide_url
- documentation_url
- maintainer_name
- maintainer_github
- public_contact_url
- created_at
- updated_at
- published_at

### Project Submissions

- id
- project_name
- submission_data
- submitter_name
- submitter_email
- submitter_github
- submission_status
- reviewer_notes
- submitted_at
- reviewed_at

### Opportunities

- id
- title
- organisation
- description
- category
- eligibility
- compensation
- deadline
- application_url
- status
- created_at
- updated_at

### Events

- id
- title
- description
- event_type
- start_date
- end_date
- participating_projects
- registration_url
- meeting_url
- status

## 12.2 Security

- Validate all submitted URLs and input data.
- Apply server-side validation.
- Protect administrative actions behind authentication.
- Prevent unauthorised project publishing.
- Add rate limiting and spam protection to submissions.
- Do not expose private maintainer contact information.
- Store only information necessary for the platform.
- Apply appropriate database access policies.
- Protect file uploads through file-type and size validation.

## 12.3 Administration

The initial admin interface should support:
- Reviewing submissions.
- Updating submission statuses.
- Editing project details.
- Publishing and unpublishing projects.
- Managing opportunities.
- Managing sprint events.

No public user accounts are required for the initial release.

---

# 13. MVP Scope

The first release should focus on the core discovery and submission workflow.

### Must Have

- Landing page.
- Explore Projects page.
- Project detail pages.
- Project submission page and working form.
- Form validation.
- Submission storage.
- Admin review workflow.
- Project approval and publishing.
- Search and basic filters.
- Responsive design.
- Social sharing metadata.

### Should Have

- Opportunities page.
- Contribution sprint page.
- Email notifications.
- Project status management.
- Basic analytics.

### Later

- Contributor accounts.
- Saved projects.
- Personal contributor profiles.
- Automated GitHub issue synchronisation.
- Contribution activity tracking.
- Maintainer dashboards.
- Community discussion.
- Project recommendations.
- Contributor recognition and badges.
- Advanced search.

Do not build these later-stage features before validating the core product.

---

# 14. Success Metrics

Measure actual platform activity rather than vanity metrics.

Initial metrics:

**Discovery**
- Number of published projects.
- Number of project page visits.
- Search and filter usage.

**Maintainer Engagement**
- Number of project submissions.
- Percentage of submissions approved.
- Number of active maintainers.

**Contributor Engagement**
- Number of contributors referred to project repositories.
- Number of contribution issues engaged with.
- Number of PRs submitted.
- Number of PRs merged, where maintainers or contributors voluntarily report them.

**Community Activity**
- Number of projects participating in sprints.
- Number of walkthrough sessions.
- Number of contributors participating.
- Number of contributors continuing after the sprint.

Do not claim that a repository visit or GitHub click equals a contribution.

---

# 15. Launch Plan

## Phase 1 — Foundation

- Finalise the product name and identity.
- Build the landing page.
- Build the project submission form.
- Implement submission storage.
- Set up basic admin review.

## Phase 2 — Project Collection

- Announce project submissions in the community.
- Invite external maintainers to submit.
- Share the submission link beyond the WhatsApp group.
- Review submissions.
- Contact selected maintainers.
- Prepare project repositories for contributors.

## Phase 3 — Public Hub

- Publish approved projects.
- Launch the project directory.
- Share the hub with the community.
- Begin collecting contributor interest and feedback.

## Phase 4 — Seven-Day Sprint

- Select seven suitable projects.
- Confirm maintainer participation.
- Publish the schedule.
- Run daily introductions and walkthroughs.
- Help members identify and work on issues.
- Track contribution progress.

## Phase 5 — Continuous Growth

- Add new projects.
- Maintain the opportunity directory.
- Host regular maintainer sessions.
- Organise more contribution sprints.
- Improve the platform based on actual usage.

---

# 16. Definition of Success

The platform succeeds when a developer can visit it, discover an interesting open-source project, understand what it does, find a realistic way to contribute and get started without needing someone to personally guide them through every step.

For maintainers, success means they can submit their projects, reach interested developers and onboard contributors who genuinely want to help.

The long-term goal is not simply to list GitHub repositories.

It is to build a reliable bridge between open-source projects and the people who want to contribute to them.

**Discover projects. Meet maintainers. Make contributions.**
