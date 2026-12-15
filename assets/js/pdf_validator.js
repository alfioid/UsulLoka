function attachPdfCheck(inputId) {
  const input = document.getElementById(inputId);
  if (!input) return;
  input.addEventListener('change', () => {
    const file = input.files[0];
    if (file && !file.name.toLowerCase().endsWith('.pdf')) {
      showAlert('error', 'Peringatan: File yang dipilih bukan .pdf. Server akan menolak berkas non-PDF.');
    }
  });
}