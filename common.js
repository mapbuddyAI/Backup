let cy = null;
let selectedNodeId = null;
let selectedNode =null;
let deleteBtn = null;
let deletedStack = [];
let searchMatches = [];
let currentMatchIndex = -1;
let reassignMode = false;
let addMode = false;
let  rearrangeFlag = false;
let useEditedText = false;
let currentTheme = 'minimal-light';
let nodeToMove = null;
let newParentCandidate = null;
let currentLayout = 'breadthfirst'; // Default
let uiInterferenceDisabled = false;
cytoscape.use(cytoscapeDagre);
let selectedFile = null;
let spinnerInterval = null;
let uploadedFileSize = 0;
let mapGenerated = false;
let lastFileType = null;
let selectedFileInput=null;
let currentEdgeColor = '#ccc';   // light grey edges
let currentFontColor = '#000';   // pure black font
let parentForNewNode = null;
let nodeInfoModal;
let tree_Data  = null;
let SummarizeEligibility = true;
function openUploadModal() {

if (mapGenerated) {
    const proceed = confirm("A mind map is already loaded. Uploading a new file will replace the current map. Continue?");
    if (!proceed) return; // ❌ Stop if user cancels
        resetMindMap(); // Clear old data if confirmed
  }
  document.querySelectorAll('.control-button')?.forEach(btn => btn.disabled = false);
  const modal = new bootstrap.Modal(document.getElementById('uploadChoiceModal'));
  modal.show();
}

function checkSummarizeEligibility() {
  return fetch('/check-and-increment', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  })
  .then(res => {
    if (!res.ok) {
      if (res.status === 403) {
        return res.json().then(data => {
                    showErrorModal("❌ Maximum download limit reached. ");
          SummarizeEligibility = false;
          return false;  // reject further processing
        });
      } else {
        throw new Error("Network response was not ok");
      }
    }
    return res.json();
  })
  .then(data => {
    if (data.allowed) {
      SummarizeEligibility = true;
    } else {
      SummarizeEligibility = false;
    }
    return SummarizeEligibility;
  })
  .catch(err => {
    console.error(err);
    SummarizeEligibility = false;
    return false;
  });
}
function triggerFileInput(type) {
 lastFileType = type;
  const inputId = {
    text: 'uploadText',
    pdf: 'uploadPDF',
    doc: 'uploadDoc',
    json:'uploadJson',
    mm:'uploadFreeplane'

  }[type];
  if (inputId) {
    const input = document.getElementById(inputId);
    input.value = ''; // Reset
    input.click();
  }
}

// Monitor file input changes
// 📌 Attach file input change listeners for all supported types
['uploadText', 'uploadPDF', 'uploadDoc','uploadJson','uploadFreeplane'].forEach(id => {
  document.getElementById(id).addEventListener('change', function () {
    const file = this.files[0];

    // ✅ If a file is selected
    if (file) {
      const ext = file.name.split('.').pop().toLowerCase(); // Get file extension

      // 🧠 Choose an icon based on file type for display
      let icon = '📄'; // default icon
      if (['png', 'jpg', 'jpeg'].includes(ext)) {
        icon = '🖼️';
      } else if (ext === 'pdf') {
        icon = '📕';
      } else if (ext === 'doc' || ext === 'docx') {
        icon = '📘';
      } else if (ext === 'txt' || ext==='json' || ext==='mm') {
        icon = '📄';
      }

      // 💬 Update UI with file name and icon
      document.getElementById('fileNameDisplay').textContent = `${icon} ${file.name}`;

      // 🔄 Clear manual text input if a file is selected
      document.getElementById('manualTextInput').value = '';

      // 🔓 Enable submit button
      document.getElementById('submitFileBtn').disabled = false;

    } else {
      // ⚠️ No file selected — reset filename display
      document.getElementById('fileNameDisplay').textContent = 'No file selected';

      // 🔍 Re-check submit button eligibility based on text or other inputs
      checkSubmitEligibility();
    }
  });
});




// Monitor manual text input
document.getElementById('manualTextInput').addEventListener('input', function () {
  const text = this.value.trim();
  if (text.length > 0) {
    // Clear file inputs and display
    ['uploadText', 'uploadPDF', 'uploadDoc','uploadJson','uploadFreeplane'].forEach(id => {
      document.getElementById(id).value = '';
    });
    document.getElementById('fileNameDisplay').textContent = "📄 Manual Input";
    document.getElementById('submitFileBtn').disabled = false;
  } else {
    checkSubmitEligibility();
  }
});
function checkSubmitEligibility() {
  const manualText = document.getElementById('manualTextInput').value.trim();
  const hasText = manualText.length > 0;

  const fileInputIds = ['uploadText', 'uploadPDF', 'uploadDoc', 'uploadJson','uploadFreeplane'];
  const maxSizes = {
    txt: 2,    // 2 MB max for text files
    pdf: 5,    // 5 MB max for PDFs
    doc: 5,
    docx: 5,
    mm:2,
    json: 2
  };

  let hasValidFile = false;
  let oversizeMsg = null;

  for (const id of fileInputIds) {
    const input = document.getElementById(id);
    if (!input || input.files.length === 0) continue;

    const file = input.files[0];
    const ext = file.name.split('.').pop().toLowerCase();

    const maxSizeMB = maxSizes[ext];
    if (maxSizeMB !== undefined) {
      const sizeMB = file.size / (1024 * 1024);
      if (sizeMB <= maxSizeMB) {
        hasValidFile = true;
        oversizeMsg = null; // ignore any previous oversize
        break;
      } else {
        oversizeMsg = `File "${file.name}" is ${sizeMB.toFixed(2)} MB (max ${maxSizeMB} MB).`;
      }
    } else {
      oversizeMsg = `Unsupported file type: ${file.name}`;
    }
  }

  document.getElementById('submitFileBtn').disabled = !(hasText || hasValidFile);

  if (oversizeMsg && !hasValidFile && !hasText) {
    showErrorModal(oversizeMsg); // ✅ your existing toast
  }
}

document.getElementById('submitFileBtn').addEventListener('click', function () {
  const manualText = document.getElementById('manualTextInput').value.trim();

const inputId = {
  text: 'uploadText',
  pdf: 'uploadPDF',
  doc: 'uploadDoc',
  json: 'uploadJson',
  mm: 'uploadFreeplane'
}[lastFileType];

const selectedFileInput = inputId && document.getElementById(inputId).files.length > 0 ? inputId : null;

  const modalInstance = bootstrap.Modal.getInstance(document.getElementById('uploadChoiceModal'));

 if (!manualText && !selectedFileInput) {
  showErrorModal("Please enter text or upload a valid file before proceeding.");
  document.getElementById('manualTextInput').classList.add('is-invalid');
  return;
}

  // ✅ Manual text: show preview
  if (manualText.length > 0) {
    document.getElementById('textPreviewArea').value = manualText;
    modalInstance.hide();
//      cleanupModals();
    new bootstrap.Modal(document.getElementById('previewModal')).show();
    return;
  }

  // ✅ File upload
  if (selectedFileInput) {
    const file = document.getElementById(selectedFileInput).files[0];
    const formData = new FormData();
    formData.append('file', file);

    uploadedFileSize = file.size;

    showSpinner();
    document.getElementById('loadingTip').classList.remove('opacity-0');
    document.getElementById('loadingTip').classList.add('opacity-100');
   let fileTypeName = selectedFileInput === 'uploadJson' ? 'JSON' : 'Freeplane (.mm)';
if (selectedFileInput === 'uploadJson') {
  fetch('/upload-json', {
    method: 'POST',
    body: formData
  })
  .then(res => res.json())
  .then(data => {
    hideSpinner();
    if (data.status === 'success') {
      modalInstance.hide();
//      Debug
//      loadMindMapData(data.mindmap);  //
            mindmapJsonRoot = data.tree;  // Store root node
                     sessionStorage.setItem("mindmapCytoscape", JSON.stringify(data.cytoscape));
                        sessionStorage.setItem("mindmapTree", JSON.stringify(data.tree));
                        // Redirect to visualization page
                        window.location.href = "/mindmap";
    } else {
      alert(data.message || `Failed to process ${fileTypeName}`);
    }
  })
  .catch(err => {
    hideSpinner();
    alert(`Upload failed for ${fileTypeName}`);
    console.error(err);
  });
  return;
}
else if( selectedFileInput === 'uploadFreeplane'){
fetch('/upload-json', {
    method: 'POST',
    body: formData
  })
  .then(res => res.json())
  .then(data => {
    hideSpinner();
    if (data.status === 'success') {
      modalInstance.hide();
//        cleanupModals();
//      loadMindMapData(data.mindmap);  //
            mindmapJsonRoot = convertCyToJson(cy);
                           mapGenerated = true;
                        sessionStorage.setItem("mindmapCytoscape", JSON.stringify(data.cytoscape));
                        sessionStorage.setItem("mindmapTree", JSON.stringify(data.tree));

                        // Redirect to visualization page
                        window.location.href = "/mindmap";


    } else {
      alert(data.message || `Failed to process ${fileTypeName}`);
    }
  })
  .catch(err => {
    hideSpinner();
    alert(`Upload failed for ${fileTypeName}`);
    console.error(err);
  });
  return;
}
else{
 // ✅ Default case (text, pdf, doc, image)
    fetch('/extract_text_preview', {
      method: 'POST',
      body: formData
    })
    .then(res => res.json())
    .then(data => {
      hideSpinner();
      if (data.error) {
        alert(data.error);
        return;
      }
      document.getElementById('textPreviewArea').value = data.preview;
      document.getElementById('selectedFileName').textContent = `📄 ${file.name}`;
       window.detectedFileType= data.filetype_detected
      console.log('Detected filetype:', window.detectedFileType);

      useEditedText = true;
      modalInstance.hide();
//        cleanupModals();
      new bootstrap.Modal(document.getElementById('previewModal')).show();
    })
    .catch(err => {
      hideSpinner();
      alert('Upload failed');
      console.error(err);
    });
}}
});

const loadingTips = [
  "🎨 Try different mind map layouts",
  "🌓 Toggle between dark & light themes",
  "📸 Download your map as an image, Freeplane (.mm), or PDF",
  "✏️ Click nodes to edit or reassign",
  "🔥 Icons help highlight important points",
  "🗑️ You can delete nodes and undo changes anytime",
  "🌈 It's color-coded based on levels for better clarity",
  "🔠 Customize font color to suit your theme",
  "🧩 Use edge colors to visually group ideas"
];

let tipIndex = 0;
let tipInterval;

function startTipRotation() {
  const tipBox = document.getElementById('loadingTip');
  const tipText = document.getElementById('tipText');

  if (!tipBox || !tipText) return;

  tipBox.classList.remove('opacity-0');
  tipBox.classList.add('opacity-100');
tipInterval = setInterval(() => {
  // Update the tip text
  tipText.textContent = loadingTips[tipIndex];

  // Restart animation by toggling class
  tipBox.classList.remove('move-slide');
  void tipBox.offsetWidth; // Forces reflow
  tipBox.classList.add('move-slide');

  // Move to next tip
  tipIndex = (tipIndex + 1) % loadingTips.length;
}, 6000);

//  tipInterval = setInterval(() => {
//    tipText.textContent = loadingTips[tipIndex];
//    tipIndex = (tipIndex + 1) % loadingTips.length;
//  }, 6000);
}
function stopTipRotation() {
  clearInterval(tipInterval);
  tipIndex = 0;
  const tipBox = document.getElementById('loadingTip');
  if (tipBox) {
    tipBox.classList.remove('opacity-100');
    tipBox.classList.add('opacity-0');
  }
}
function showSpinner(message = "Processing...", start = 10) {
  setButtonsDisabled(true);
  const spinner = document.getElementById('spinner');
  const statusText = document.getElementById('spinnerStatus');
  const percentText = document.getElementById('spinnerPercentText');
  const loadingTips = document.getElementById('loadingTip');

  spinner.classList.add('show');
  spinner.classList.remove('hide');

  if (statusText) statusText.textContent = message;
  if (percentText) percentText.textContent = `${start}%`;

  if (loadingTips) {
    loadingTips.classList.remove('opacity-0');
    loadingTips.classList.add('opacity-100');
  }

  startTipRotation(); // ✅ keep rotating tips if needed
}


function updateProgress(value) {
  const progressBar = document.getElementById('spinnerProgressBar');
  const percentText = document.getElementById('spinnerPercentText');
  const displayedProgress = Math.min(value, 99);
  if (progressBar) {
    progressBar.style.width = `${displayedProgress}%`;
    progressBar.setAttribute('aria-valuenow', Math.floor(displayedProgress));
  }
  if (percentText) {
    percentText.textContent = `${Math.floor(displayedProgress)}%`;
  }
}
// Call this when summarization completes
function completeSpinner() {
  clearInterval(spinnerInterval);
  updateProgress(100);
  setTimeout(hideSpinner, 500);
}

function hideSpinner() {
      setButtonsDisabled(false);
  const spinner = document.getElementById('spinner');
  spinner.classList.remove('show');
  spinner.classList.add('hide');

  // Finish bar
  const progressBar = document.getElementById('spinnerProgressBar');
  const percentText = document.getElementById('spinnerPercentText');
  if (progressBar) {
    progressBar.style.width = `100%`;
    progressBar.setAttribute('aria-valuenow', 100);
  }
  if (percentText) {
    percentText.textContent = `100%`;
  }

  if (spinnerInterval) clearInterval(spinnerInterval);
}
function openAddTaskModal() {
  const uploadModalEl = document.getElementById('uploadChoiceModal');
  if (uploadModalEl) {
    const uploadModal = bootstrap.Modal.getOrCreateInstance(uploadModalEl);
    uploadModal.hide(); // Hide upload modal if open
   }

//  cleanupModals();

  const taskModalEl = document.getElementById('addTaskModal');
  if (taskModalEl) {
    const taskModal = bootstrap.Modal.getOrCreateInstance(taskModalEl);
    taskModal.show(); // Show task modal
  }
}

function closeAddTaskModal() {
  const taskModal = bootstrap.Modal.getInstance(document.getElementById('addTaskModal'));
  if (taskModal) taskModal.hide();
//  cleanupModals();

  document.getElementById('taskTitle').value = '';
}

function createTaskRoot() {
  const title = document.getElementById('taskTitle').value.trim();

  if (!title) {
    alert("Task title is required.");
    return;
  }

  const rootId = 'root_' + Date.now();

  const rootNode = {
    data: {
      id: rootId,
      label: title,
//      description: desc,
      level: 0
    },
    style: {
  'background-color': `hsl(220, 80%, 40%)`,
  'font-weight': 'bold',
  'text-valign': 'center',
  'text-halign': 'center'
}
  };

  // Create data object with single root node for rendering/reset
  const data = {
    elements: [rootNode]
  };
//  debug
                        sessionStorage.setItem("mindmapCytoscape", JSON.stringify(data));

//    renderCytoscape(data);
    mapGenerated= true;
  //    applyLayout('breadthfirst');
  closeAddTaskModal();
   // Redirect to visualization page
                        window.location.href = "/mindmap";
}

function showErrorModal(message) {
  const modalBody = document.getElementById('errorModalBody');
  modalBody.textContent = message;

  const errorModalEl = document.getElementById('errorModal');
  const modal = new bootstrap.Modal(errorModalEl);
  modal.show();
}
function showUpload() {
document.getElementById('uploadSection').classList.remove('d-none');
  document.getElementById('cy-wrapper').style.height = '85vh'; // reset to original height
}
document.addEventListener("DOMContentLoaded", function () {
  const closeBtn = document.getElementById("previewCloseBtn");
  closeBtn.addEventListener("click", function () {
    document.getElementById("fileNameDisplay").textContent = "No file selected";
     document.getElementById('manualTextInput').value = '';
         document.getElementById('uploadText').value = '';
    document.getElementById('uploadPDF').value = '';
    document.getElementById('uploadDoc').value = '';
    document.getElementById('uploadJson').value = '';
    document.getElementById('uploadFreeplane').value = '';


  });
});
// Reset Upload Modal input only when its Close button is clicked

document.addEventListener('DOMContentLoaded', () => {
  const uploadModal = document.getElementById('uploadChoiceModal');

  if (uploadModal) {
    uploadModal.addEventListener('hidden.bs.modal', () => {
      // Reset file name and textarea when modal closes
      const fileDisplay = document.getElementById("fileNameDisplay");
      const manualInput = document.getElementById('manualTextInput');
      if (fileDisplay) fileDisplay.textContent = "No file selected";
      if (manualInput) manualInput.value = '';
          document.getElementById('uploadText').value = '';
    document.getElementById('uploadPDF').value = '';
    document.getElementById('uploadDoc').value = '';
    document.getElementById('uploadJson').value = '';
    document.getElementById('uploadFreeplane').value = '';

    });
  }
});
// Reset Preview Modal content only when its Close button is clicked

document.addEventListener('DOMContentLoaded', () => {
  const uploadModal = document.getElementById('previewModal');

  if (uploadModal) {
    uploadModal.addEventListener('hidden.bs.modal', () => {
      // Reset file name and textarea when modal closes
      const fileDisplay = document.getElementById("fileNameDisplay");
      const manualInput = document.getElementById('manualTextInput');
      if (fileDisplay) fileDisplay.textContent = "No file selected";
      if (manualInput) manualInput.value = '';
    });
  }
});

//Summary
function showFullScreenSummary(tree) {
    const container = document.getElementById('fullscreenSummaryContent');
    container.innerHTML = ''; // clear previous content

    container.style.display = 'flex';
    container.style.flexWrap = 'wrap';
    container.style.gap = '16px';
    container.style.justifyContent = 'flex-start';
    container.style.overflowY = 'auto'; // scroll if many cards
    container.style.userSelect = 'none';

    // Disable right-click
    container.addEventListener('contextmenu', e => e.preventDefault());

    // Helper function to create a single card
    function createCard(level1, index) {
        const card = document.createElement('div');
        card.classList.add('summary-card');
        card.style.borderRadius = '8px';
        card.style.padding = '15px';
        card.style.flex = '1 1 300px';
        card.style.minWidth = '250px';
        card.style.marginBottom = '16px';
        card.style.background = `hsl(${index * 50 % 360}, 70%, 90%)`;
        card.style.border = `2px solid hsl(${index * 50 % 360}, 70%, 60%)`;
        card.style.boxShadow = '0 4px 12px rgba(0,0,0,0.08)';
        card.style.opacity = '0';
        card.style.transform = 'translateY(20px)';
        card.style.transition = 'opacity 0.3s ease, transform 0.3s ease';

        // Card heading
        const title = document.createElement('h4');
        title.innerText = level1.name || 'Untitled';
        title.style.marginBottom = '10px';
        card.appendChild(title);

        // Card content as bullet points
        if (level1.children && level1.children.length > 0) {
            const ul = document.createElement('ul');
            ul.style.paddingLeft = '18px';
            level1.children.forEach(child => {
                const li = document.createElement('li');
                li.innerText = child.name || '';
                li.style.marginBottom = '6px';
                ul.appendChild(li);
            });
            card.appendChild(ul);
        }

        // Optional: hover effect to highlight Cytoscape node
        card.addEventListener('mouseenter', () => {
            if (window.cy && level1.id) {
                const node = window.cy.getElementById(level1.id);
                node && node.addClass('highlight-node');
            }
        });
        card.addEventListener('mouseleave', () => {
            if (window.cy && level1.id) {
                const node = window.cy.getElementById(level1.id);
                node && node.removeClass('highlight-node');
            }
        });

        return card;
    }

    // Progressive reveal animation
    tree.children.forEach((level1, index) => {
        const card = createCard(level1, index);
        container.appendChild(card);
        setTimeout(() => {
            card.style.opacity = '1';
            card.style.transform = 'translateY(0)';
        }, index * 120); // stagger by 120ms
    });

    // Show full-screen summary container
    document.getElementById('fullscreenSummary').classList.remove('d-none');
}

//save summary
document.getElementById('saveSummaryImgBtn').addEventListener('click', async () => {
  const isAllowed = await checkSummarizeEligibility();
  if (!isAllowed) return;
    const container = document.getElementById('fullscreenSummaryContent');
      showWaitPopup("Saving image, please wait...");
    try {
        // Convert container to canvas
        const canvas = await html2canvas(container, {
            backgroundColor: null, // keep transparent if needed
            scale: 2 // higher scale for better quality
        });

        // Convert canvas to image
        const image = canvas.toDataURL('image/png');

        // Create a temporary link and download
        const link = document.createElement('a');
        link.href = image;
        link.download = 'summary.png';
        link.click();
    } catch (err) {
        console.error('Failed to save summary as image:', err);
        alert('Could not save summary as image.');
    }
    finally {
    hideWaitPopup();
  }
});

// Save button — reuse backend DOCX route
document.getElementById('saveSummaryBtn').addEventListener('click', async () => {
  const isAllowed = await checkSummarizeEligibility();
  if (!isAllowed) return;

  if (!tree_Data || !tree_Data.tree) {
    alert("No summary available to export.");
    return;
  }

  showWaitPopup("Saving summary, please wait...");

  fetch('/export-docx', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(tree_Data.tree)  // send the tree
  })
  .then(response => {
    if (!response.ok) throw new Error("Failed to generate DOCX");
    return response.blob();
  })
  .then(blob => {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'summary.docx';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  })
  .catch(error => alert("Error exporting DOCX: " + error.message))
  .finally(() => {
    hideWaitPopup();
  });
});


//exit
document.getElementById('backToDashboardBtn').addEventListener('click', () => {
    document.getElementById('fullscreenSummary').classList.add('d-none');
});

function showWaitPopup(message = "Please wait...") {
  const popup = document.createElement('div');
  popup.id = 'waitPopup';
  popup.style.position = 'fixed';
  popup.style.top = '50%';
  popup.style.left = '50%';
  popup.style.transform = 'translate(-50%, -50%)';
  popup.style.background = 'rgba(0,0,0,0.8)';
  popup.style.color = '#fff';
  popup.style.padding = '1rem 2rem';
  popup.style.borderRadius = '8px';
  popup.style.zIndex = 999999;
  popup.innerText = message;
  document.body.appendChild(popup);
}

function hideWaitPopup() {
  const popup = document.getElementById('waitPopup');
  if (popup) popup.remove();
}
function setButtonsDisabled(state) {
  // Disable only buttons with the shared class, not all buttons
  const buttons = document.querySelectorAll('.disable-during-mode');
  buttons.forEach(btn => {
    btn.disabled = state;
  });
}
async function generateMindMap(actionType) {
    const modalEl = document.getElementById('previewModal');
    let modalInstance = bootstrap.Modal.getInstance(modalEl);
    if (!modalInstance) modalInstance = new bootstrap.Modal(modalEl);
    modalInstance.hide();
    cleanupModals();

    showSpinner("Starting mind map generation...", 10);

    const previewText = document.getElementById('textPreviewArea').value.trim();
    const progressBar = document.getElementById('spinnerProgressBar');
    const percentText = document.getElementById('spinnerPercentText');
    const statusText = document.getElementById('spinnerStatus');

    let progress = 10;
    const messages = [
        { text: "Analyzing text...", range: [0, 20] },
        { text: "Identifying headings and key terms...", range: [21, 40] },
        { text: "Summarizing content intelligently...", range: [41, 60] },
        { text: "Organizing topics into a structured map...", range: [61, 80] },
        { text: "Almost done...", range: [81, 90] }
    ];

    const progressInterval = setInterval(() => {
        if (progress >= 90) return;
        progress += Math.random() * 1.2;
        if (progressBar) {
            progressBar.style.width = `${progress}%`;
            progressBar.setAttribute('aria-valuenow', Math.floor(progress));
        }
        if (percentText) percentText.textContent = `${Math.floor(progress)}%`;

        const msg = messages.find(m => progress >= m.range[0] && progress <= m.range[1]);
        if (msg && statusText) statusText.textContent = msg.text;
    }, 250);

    try {
        const response = await fetch('/process_preview_text', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: previewText, action: actionType, filetype: window.detectedFileType })
        });

        clearInterval(progressInterval);

        if (!response.ok) throw new Error("Failed to process text");

        if (actionType === 'generateMindmap') {
            const data = await response.json();
            let finalProgress = progress;

            const finalInterval = setInterval(() => {
                if (finalProgress >= 100) {
                    clearInterval(finalInterval);
                    if (statusText) statusText.textContent = "Mind map ready!";
                    setTimeout(() => {
                        hideSpinner();
                        mindmapJsonRoot = data.tree;
//                        renderCytoscape(data.cytoscape);
                        mapGenerated = true;
                                                // Store both structures
                        sessionStorage.setItem("mindmapCytoscape", JSON.stringify(data.cytoscape));
                        sessionStorage.setItem("mindmapTree", JSON.stringify(data.tree));

                        // Redirect to visualization page
                        window.location.href = "/mindmap";

//                        showMap();
                    }, 800);
                    return;
                }

                finalProgress += 2;
                if (progressBar) {
                    progressBar.style.width = `${finalProgress}%`;
                    progressBar.setAttribute('aria-valuenow', Math.floor(finalProgress));
                }
                if (percentText) percentText.textContent = `${Math.floor(finalProgress)}%`;
            }, 80);

        } else if (actionType === 'summarizeOnly') {

            const text = await response.text();   // get raw text

    try {
         tree_Data  = JSON.parse(text);    // parse manually
    console.log("tree_Data:", tree_Data);

        if (!tree_Data.tree) {
            hideSpinner();
            alert("No summary available.");
            return;
        }

        hideSpinner();
        showFullScreenSummary(tree_Data.tree);
    } catch (e) {
        hideSpinner();
        console.error("Failed to parse JSON:", e);
        alert("Server did not return valid JSON.");
    }

        }

    } catch (error) {
        clearInterval(progressInterval);
        hideSpinner();
        console.error('Error:', error);
        alert('Error generating mind map or summary');
    }
}
function cleanupModals() {
  // Remove any leftover modal backdrops (the dark overlay)
  document.querySelectorAll('.modal-backdrop').forEach(el => el.remove());

  // Remove 'modal-open' class from body (Bootstrap adds this to prevent scrolling)
  document.body.classList.remove('modal-open');

  // Reset any inline styles that might block interactions
  document.body.style.paddingRight = ''; // sometimes added by BS
  document.body.style.overflow = '';     // reset scroll lock

  // Optional: reset cursor if needed
  if (cy && cy.container) {
    cy.container().style.cursor = 'default';
  }
}
function convertCyToJson(cy) {
  if (!cy) return null;

  // Find the root node(s) - node(s) with no incoming edges
  const nodes = cy.nodes();
  let rootNodes = nodes.filter(node => node.indegree() === 0);

  if (rootNodes.length === 0) {
    console.warn("No root node found");
    return null;
  }

  // Helper: recursively build tree from a node
  function buildTree(node) {
    const nodeId = node.id();
    const nodeData = node.data();

    // Find children: nodes where edge source = current nodeId
    const childrenEdges = cy.edges(`[source = "${nodeId}"]`);
    const childrenNodes = childrenEdges.targets();

    return {
      name: nodeData.label || "Unnamed",
      children: childrenNodes.map(childNode => buildTree(childNode))
    };
  }

  // If multiple roots, return array; else return single tree
  if (rootNodes.length === 1) {
    return buildTree(rootNodes[0]);
  } else {
    return rootNodes.map(rootNode => buildTree(rootNode));
  }
}
