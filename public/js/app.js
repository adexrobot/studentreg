(function () {
  const SKILLS = [
    { key: 'critical_thinking', label: 'Critical Thinking' },
    { key: 'written_communication', label: 'Written Communication' },
    { key: 'mathematical_reasoning', label: 'Mathematical Reasoning' },
    { key: 'time_management', label: 'Time Management' },
    { key: 'research_skills', label: 'Research Skills' },
  ];
  const RATINGS = ['Poor', 'Fair', 'Good', 'Excellent'];
  const MAX_FILE_SIZE = 10 * 1024 * 1024;
  const ALLOWED_TYPES = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];

  const form = document.getElementById('registrationForm');
  const essay = document.getElementById('academic_goals_essay');
  const wordCountEl = document.getElementById('wordCount');
  const wordCountStatus = document.getElementById('wordCountStatus');
  const skillsGrid = document.getElementById('skillsGrid');
  const uploadProgressWrap = document.getElementById('uploadProgressWrap');
  const uploadProgressBar = document.getElementById('uploadProgressBar');
  const uploadPercent = document.getElementById('uploadPercent');
  const submitBtn = document.getElementById('submitBtn');
  const formError = document.getElementById('formError');
  const successModal = document.getElementById('successModal');

  function countWords(text) {
    return text.trim().split(/\s+/).filter(Boolean).length;
  }

  function buildSkillsGrid() {
    skillsGrid.innerHTML = SKILLS.map((skill, i) => {
      const cells = RATINGS.map((r) => `
        <td class="p-2 border border-slate-200 text-center">
          <input type="radio" name="${skill.key}" value="${r}" class="text-brand-600 focus:ring-brand-500" aria-label="${skill.label} - ${r}" />
        </td>`).join('');
      const rowClass = i === SKILLS.length - 1 ? 'last:rounded-b-lg' : '';
      return `<tr class="${rowClass}" data-skill="${skill.key}">
        <td class="p-2 border border-slate-200 font-medium text-slate-700 bg-slate-50">${skill.label}</td>
        ${cells}
      </tr>`;
    }).join('');
  }

  function updateWordCount() {
    const n = countWords(essay.value);
    wordCountEl.textContent = `${n} word${n !== 1 ? 's' : ''} (required: 20 to 100)`;
    if (n < 20) {
      wordCountStatus.textContent = `${20 - n} more needed`;
      wordCountStatus.className = 'font-medium text-amber-600';
    } else if (n > 100) {
      wordCountStatus.textContent = `${n - 100} over limit`;
      wordCountStatus.className = 'font-medium text-red-600';
    } else {
      wordCountStatus.textContent = 'Within range';
      wordCountStatus.className = 'font-medium text-green-600';
    }
  }

  function showFieldError(fieldOrGroup, message) {
    const container = fieldOrGroup.closest('div') || fieldOrGroup.parentElement;
    let err = container.querySelector('.error-msg');
    if (!err && fieldOrGroup.dataset) {
      err = fieldOrGroup.parentElement.querySelector('.error-msg');
    }
    if (err) {
      err.textContent = message;
      err.classList.remove('hidden');
    }
    const input = container.querySelector('input, textarea, select');
    if (input) input.classList.add('border-red-500');
  }

  function clearErrors() {
    form.querySelectorAll('.error-msg').forEach((el) => {
      el.textContent = '';
      el.classList.add('hidden');
    });
    form.querySelectorAll('input, textarea').forEach((el) => {
      el.classList.remove('border-red-500');
    });
    const skillErr = document.querySelector('[data-skill-error]');
    if (skillErr) skillErr.classList.add('hidden');
    formError.classList.add('hidden');
  }

  function getRadioValue(name) {
    const checked = form.querySelector(`input[name="${name}"]:checked`);
    return checked ? checked.value : '';
  }

  function validateEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function validatePhone(phone) {
    const digits = phone.replace(/\D/g, '');
    return digits.length >= 7;
  }

  function validateFile(input) {
    if (!input.files || !input.files[0]) {
      return 'Please select a file.';
    }
    const file = input.files[0];
    if (!ALLOWED_TYPES.includes(file.type)) {
      return 'Only PDF, JPG, and PNG files are allowed.';
    }
    if (file.size > MAX_FILE_SIZE) {
      return 'File must be 10 MB or smaller.';
    }
    return null;
  }

  function validateForm() {
    clearErrors();
    let valid = true;
    let firstInvalid = null;

    function fail(el, msg) {
      valid = false;
      showFieldError(el, msg);
      if (!firstInvalid) firstInvalid = el;
    }

    const fullName = document.getElementById('full_name');
    if (!fullName.value.trim()) fail(fullName, 'Full legal name is required.');

    const dob = document.getElementById('date_of_birth');
    if (!dob.value) fail(dob, 'Date of birth is required.');

    ['gender', 'civil_status', 'citizenship_status', 'academic_status'].forEach((name) => {
      if (!getRadioValue(name)) {
        const groupEl = form.querySelector(`[data-radio-group="${name}"]`);
        const wrapper = groupEl?.parentElement || groupEl;
        fail(wrapper || form, `Please select ${name.replace(/_/g, ' ')}.`);
      }
    });

    const address = document.getElementById('residential_address');
    if (!address.value.trim()) fail(address, 'Residential address is required.');

    const phone = document.getElementById('phone');
    if (!phone.value.trim()) fail(phone, 'Phone number is required.');
    else if (!validatePhone(phone.value)) fail(phone, 'Enter a valid phone number.');

    const email = document.getElementById('email');
    if (!email.value.trim()) fail(email, 'Email is required.');
    else if (!validateEmail(email.value)) fail(email, 'Enter a valid email address.');

    const gpa = document.getElementById('gpa');
    const gpaVal = parseFloat(gpa.value);
    if (gpa.value === '' || Number.isNaN(gpaVal)) fail(gpa, 'GPA is required.');
    else if (gpaVal < 88) fail(gpa, 'GPA must be at least 88%.');
    else if (gpaVal > 100) fail(gpa, 'GPA cannot exceed 100%.');

    const words = countWords(essay.value);
    if (words < 20 || words > 100) {
      fail(essay, `Essay must be 20 to 100 words (currently ${words}).`);
    }

    let missingSkill = false;
    SKILLS.forEach((skill) => {
      if (!getRadioValue(skill.key)) missingSkill = true;
    });
    if (missingSkill) {
      const skillErr = document.querySelector('[data-skill-error]');
      skillErr.textContent = 'Please rate all skills in the proficiency grid.';
      skillErr.classList.remove('hidden');
      valid = false;
    }

    ['cet_result', 'shs_certificate', 'shs_report_card'].forEach((id) => {
      const input = document.getElementById(id);
      const fileErr = validateFile(input);
      if (fileErr) fail(input.closest('.file-field') || input, fileErr);
    });

    if (!valid && firstInvalid) {
      firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    return valid;
  }

  function buildFormData() {
    const fd = new FormData();
    fd.append('full_name', document.getElementById('full_name').value.trim());
    fd.append('date_of_birth', document.getElementById('date_of_birth').value);
    fd.append('gender', getRadioValue('gender'));
    fd.append('civil_status', getRadioValue('civil_status'));
    fd.append('residential_address', document.getElementById('residential_address').value.trim());
    fd.append('phone', document.getElementById('phone').value.trim());
    fd.append('email', document.getElementById('email').value.trim());
    fd.append('citizenship_status', getRadioValue('citizenship_status'));
    fd.append('academic_status', getRadioValue('academic_status'));
    fd.append('gpa', document.getElementById('gpa').value);
    fd.append('academic_goals_essay', essay.value.trim());

    form.querySelectorAll('input[name="extracurricular"]:checked').forEach((cb) => {
      fd.append('extracurricular', cb.value);
    });

    SKILLS.forEach((s) => fd.append(s.key, getRadioValue(s.key)));

    fd.append('cet_result', document.getElementById('cet_result').files[0]);
    fd.append('shs_certificate', document.getElementById('shs_certificate').files[0]);
    fd.append('shs_report_card', document.getElementById('shs_report_card').files[0]);

    const clarity = getRadioValue('form_clarity_rating');
    if (clarity) fd.append('form_clarity_rating', clarity);

    return fd;
  }

  function submitWithProgress(fd) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/register');

      xhr.upload.addEventListener('progress', (e) => {
        if (e.lengthComputable) {
          const pct = Math.round((e.loaded / e.total) * 100);
          uploadProgressBar.style.width = `${pct}%`;
          uploadPercent.textContent = `${pct}%`;
        }
      });

      xhr.addEventListener('load', () => {
        let data;
        try {
          data = JSON.parse(xhr.responseText);
        } catch {
          reject(new Error('Invalid server response.'));
          return;
        }
        if (xhr.status >= 200 && xhr.status < 300) resolve(data);
        else reject(new Error(data.error || 'Submission failed.'));
      });

      xhr.addEventListener('error', () => reject(new Error('Network error. Please try again.')));
      xhr.send(fd);
    });
  }

  function showSuccess(data) {
    document.getElementById('successMessage').textContent = data.message || 'Your application has been received successfully.';
    document.getElementById('successId').textContent = data.id ? `Reference ID: #${data.id}` : '';
    successModal.classList.remove('hidden');
  }

  // Clarity rating visual state
  document.querySelectorAll('.clarity-btn').forEach((label) => {
    const radio = label.querySelector('input[type="radio"]');
    radio.addEventListener('change', () => {
      document.querySelectorAll('.clarity-btn').forEach((l) => {
        l.classList.remove('selected', 'border-brand-600', 'bg-brand-50', 'text-brand-700');
        l.classList.add('border-slate-200', 'text-slate-600');
      });
      if (radio.checked) {
        label.classList.remove('border-slate-200', 'text-slate-600');
        label.classList.add('selected', 'border-brand-600', 'bg-brand-50', 'text-brand-700');
      }
    });
  });

  document.getElementById('closeSuccess').addEventListener('click', () => {
    successModal.classList.add('hidden');
    form.reset();
    updateWordCount();
    document.querySelectorAll('.clarity-btn').forEach((l) => {
      l.classList.remove('selected', 'border-brand-600', 'bg-brand-50', 'text-brand-700');
      l.classList.add('border-slate-200', 'text-slate-600');
    });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    submitBtn.disabled = true;
    uploadProgressWrap.classList.remove('hidden');
    uploadProgressBar.style.width = '0%';
    uploadPercent.textContent = '0%';

    try {
      const data = await submitWithProgress(buildFormData());
      showSuccess(data);
    } catch (err) {
      formError.textContent = err.message;
      formError.classList.remove('hidden');
      formError.scrollIntoView({ behavior: 'smooth' });
    } finally {
      submitBtn.disabled = false;
      setTimeout(() => {
        uploadProgressWrap.classList.add('hidden');
        uploadProgressBar.style.width = '0%';
      }, 800);
    }
  });

  essay.addEventListener('input', updateWordCount);
  buildSkillsGrid();
  updateWordCount();
})();
