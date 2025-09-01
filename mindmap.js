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
let currentLayout = 'dagre'; // Default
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
const revealBtns = {}; // keyed by node ID
let hiddenChildren = {};  // global object to track hidden children per node



// Level-Based Node Colors
const levelColors = {
  0: { border: 'hsl(220, 80%, 65%)', fill: '#fff', fontWeight: '700', fontSize: 28 },
  1: { border: 'hsl(120, 70%, 60%)', fill: '#fff', fontWeight: '600', fontSize: 22 },
  2: { border: 'hsl(45, 85%, 60%)', fill: '#fff', fontWeight: '500', fontSize: 18 },
  3: { border: 'hsl(330, 70%, 65%)', fill: '#fff', fontWeight: '500', fontSize: 16 }
};

// Base Node & Edge Styles
//function getBaseStyles() {
//  return [
//    {
//      selector: 'node',
//      style: {
//        'shape': 'round-rectangle',
//        'background-color': (ele) => levelColors[ele.data('level')]?.fill || '#fff',
//        'border-width': (ele) => {
//          const lvl = ele.data('level') ?? 2;
//          return lvl === 0 ? 4 : lvl === 1 ? 3 : 2;
//        },
//        'border-color': (ele) => levelColors[ele.data('level')]?.border || '#ccc',
//        'color': '#111',
//        'font-family': 'Inter, sans-serif',
//        'font-weight': (ele) => levelColors[ele.data('level')]?.fontWeight || '500',
//        'font-size': (ele) => levelColors[ele.data('level')]?.fontSize || 16,
//        'text-valign': 'center',
//        'text-halign': 'center',
//        'text-wrap': 'wrap',
//        'text-max-width': 120,
//        'text-outline-width': 0,
//        'shadow-blur': 12,
//        'shadow-color': 'rgba(0,0,0,0.2)',
//        'shadow-offset-x': 2,
//        'shadow-offset-y': 2,
//        'transition-property': 'background-color, border-color, width, height, font-size, shadow-blur',
//        'transition-duration': '0.4s'
//      }
//    },
//    {
//      selector: 'edge',
//      style: {
//        'curve-style': 'bezier',
//        'line-color': '#d1d5db',
//        'width': 2,
//        'target-arrow-shape': 'triangle',
//        'target-arrow-color': '#d1d5db',
//        'opacity': 0.8,
//        'transition-property': 'line-color, opacity',
//        'transition-duration': '0.3s'
//      }
//    },
//    {
//      selector: 'node:selected',
//      style: {
//        'border-width': 5,
//        'border-color': '#f59e0b',
//        'shadow-blur': 25,
//        'shadow-color': 'rgba(245,158,11,0.5)'
//      }
//    }
//  ];
//}
function getBaseStyles() {
  return [
    {
      selector: 'node',
      style: {
        'shape': 'round-rectangle',
        'background-color': (ele) => levelColors?.[ele.data('level')]?.fill || '#fff',
        'border-width': (ele) => {
          const lvl = ele.data('level') ?? 2;
          return lvl === 0 ? 4 : lvl === 1 ? 3 : 2;
        },
        'border-color': (ele) => levelColors?.[ele.data('level')]?.border || '#ccc',
        'color': '#111',
        'font-family': 'Inter, sans-serif',
//        'font-weight': (ele) => levelColors?.[ele.data('level')]?.fontWeight || '500',
        'font-size': (ele) => levelColors?.[ele.data('level')]?.fontSize || '16px',
        'text-valign': 'center',
        'text-halign': 'center',
        'text-wrap': 'wrap',
        'text-max-width': 120,
        'text-outline-width': 0,
        'transition-property': 'background-color, border-color, width, height',
        'transition-duration': '0.4s'
      }
    },
    {
      selector: 'edge',
      style: {
        'curve-style': 'bezier',
        'line-color': '#d1d5db',
        'width': 2,
        'target-arrow-shape': 'triangle',
        'target-arrow-color': '#d1d5db',
        'opacity': 0.8,
        'transition-property': 'line-color, opacity',
        'transition-duration': '0.3s'
      }
    },
    {
      selector: 'node:selected',
      style: {
        'border-width': 5,
        'border-color': '#f59e0b'
      }
    }
  ];
}

// Animations & Interactions
function attachAnimations(cy) {
  if (!cy) return;

cy.on('mouseover', 'node', e => {
  const node = e.target;
  node.animate({
    style: {
      'shadow-blur': 20,
      'shadow-color': '#6366f1', // or dynamic theme color
      'shadow-opacity': 0.6
    }
  }, { duration: 200 });
});

cy.on('mouseout', 'node', e => {
  const node = e.target;
  node.animate({
    style: {
      'shadow-blur': 0,
      'shadow-opacity': 0
    }
  }, { duration: 200 });
});

  // Pop-in animation on load (staggered)
  cy.nodes().forEach((n, i) => {
    if (!n || !n.style) return;
    n.style('opacity', 0);
    setTimeout(() => {
      if (n && n.animate) {
        n.animate({ style: { opacity: 1 } }, { duration: 400 });
      }
    }, i * 50);
  });
}

// Call this after successful rendering of JSON or MM
function generateDynamicLevelStyles(elements) {
  const levels = new Set();

  elements.forEach(el => {
    if (el.isNode && el.isNode()) {
      const level = el.data('level');
      if (typeof level !== 'undefined') levels.add(level);
    }
  });

  const styles = [];
  [...levels].sort((a,b)=>a-b).forEach((level,index)=>{
    const hue = (index*50)%360;
    const borderColor = `hsl(${hue}, 70%, 60%)`;
    const textColor = '#111';

    styles.push({
      selector:`node.level-${level}`,
      style:{
        'label':'data(label)',
        'font-size':'data(fontSize)',
        'font-family':'Trebuchet MS,Verdana',
        'text-valign':'center',
        'text-halign':'center',
        'shape':'round-rectangle',
        'width':'label',
        'height':'label',
        'padding-left':10,
        'padding-right':10,
        'padding-top':6,
        'padding-bottom':6,
        'border-width':2,
        'border-color':borderColor,
        'background-color':'transparent',
        'background-opacity':0.01,
        'color':textColor
      }
    });
  });

  return styles;
}

document.addEventListener('DOMContentLoaded', () => {
    updateUndoButtonState();
});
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

async function generateMindMap(actionType) {
//    if (actionType === 'summarizeOnly') {
//        const checkResult = await checkSummarizeEligibility();
//        if (!checkResult) return;
//    }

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

function renderCytoscape(data) {
    const maxFontSize = 30;
    const minFontSize = 10;

    // Add dynamic font size to each node
    data.elements.forEach(el => {
        if (el.data.label) {
            const len = el.data.label.length;
            const fontSize = Math.max(minFontSize, maxFontSize - Math.sqrt(len) * 1.2);
            el.data.fontSize = fontSize;
        }
    });
//  const initialElements = filterElementsForInitialView(data.elements);

//hiddenChildren = populateHiddenChildren(data.elements);

    // Step 1: Initialize Cytoscape WITHOUT styles (we’ll apply them after assigning classes)
    cy = cytoscape({
        container: document.getElementById('cy'),
        elements: data.elements,
        layout: {
            name: 'preset'  // preset layout prevents Cytoscape from moving nodes
//            directed: true,
//            spacingFactor: 1.2,          // Increase to prevent overlap (try 1.1 to 2)
//            animate: true,
//            circle: false,
//            padding: 50,                 // Add more padding around layout
//            avoidOverlap: true,         // Try adding this too
//            nodeDimensionsIncludeLabels: true
        },
        userZoomingEnabled: true,   // ✅ allow mouse wheel zoom
        userPanningEnabled: true,
        boxSelectionEnabled: true,
        autoungrabify: false,
        minZoom: 0.2,
        maxZoom: 2,
        wheelSensitivity: 0.2,
        style: getBaseStyles()   // Empty for now
    });

    // Step 2: Assign level classes to nodes (e.g., 'level-0', 'level-1')
    cy.nodes().forEach(node => {
        const level = node.data('level');
        if (typeof level !== 'undefined') {
            node.addClass(`level-${level}`);
        }
    });

    // Step 3: Apply generated styles (now that class names exist)
//    const styleJson = [
//        ...generateDynamicLevelStyles(cy.elements()),
//        {
//            selector: 'edge',
//            style: {
//                'width': 2,
//                'line-color': '#ccc',
//                'target-arrow-color': '#ccc',
//                'target-arrow-shape': 'triangle'
//            }
//        }
//    ];
//    cy.style().fromJson(styleJson);
applyLayout(currentLayout);
//        applySplitTreeLayout(cy);
        cy.ready(() => {
    // Nodes have positions, layout is done
//    attachRevealButtons(cy, data.elements);  // pass allElements as second argument
});

   cy.on('mouseover', 'node', evt => {
        const node = evt.target;
        selectedNodeId = node.id();
        createDeleteButtonForNode(node);
    });

    cy.on('mouseout', 'node', evt => {
        removeDeleteButtonForNode();
    });

    cy.on('unselect', 'node', () => {
        selectedNodeId = null;
    });
    enableAddNodeMode(cy, document.getElementById('addNodeBtn'), showToast);
    enableReassignMode(cy, document.getElementById('reassignParentBtn'), document.getElementById('reassignHint'), showToast, deletedStack);
    cy.on('tap', 'node', showNodeInfograph);

document.getElementById('edit-node-button').addEventListener('click', function () {
            if (!selectedNode) return;
            const input = document.getElementById('nodeEditInput');
            input.value = selectedNode.data('label') || '';
            document.getElementById('nodeSummary').classList.add('d-none');
            input.classList.remove('d-none');
            document.getElementById('save-node-button').classList.remove('d-none');
            document.getElementById('edit-node-button').classList.add('d-none');
        });

document.getElementById('save-node-button').addEventListener('click', function () {
    const input = document.getElementById('nodeEditInput');
    const newLabel = input.value;

     if (!newLabel) {
        showErrorModal("Node label cannot be empty.");
        input.focus();
        return;
    }
    if (selectedNode) {
        selectedNode.data('label', newLabel);
        document.getElementById('nodeSummary').textContent = newLabel;
    }

    // Restore UI
    document.getElementById('nodeSummary').classList.remove('d-none');
    input.classList.add('d-none');
    document.getElementById('save-node-button').classList.add('d-none');
    document.getElementById('edit-node-button').classList.remove('d-none');

    // ✅ Fix stuck screen by clearing modal overlay
    document.querySelectorAll('.modal-backdrop').forEach(el => el.remove());
    document.body.classList.remove('modal-open');
    document.body.style.overflow = 'auto';
});
    attachAnimations(cy);

    // ✅ Fit map to screen after rendering
    cy.center();
    cy.fit(cy.elements(), 50);
applyTheme('minimal-light')

   cy.ready(() => {

        document.getElementById("layout-label").textContent = "Layout: " + capitalizeLayoutName(currentLayout);
    });
}
//export
document.getElementById('saveImageBtn').addEventListener('click', async function () {
  const isAllowed = await checkSummarizeEligibility();
  if (!isAllowed) return;
  if (!cy) return showErrorModal("❌ No mind map available");

  // Decide background color
  const exportBg = currentTheme === 'minimal-dark' ? '#000000' : '#ffffff';

  // Get bounding box of all elements
  const bounds = cy.extent(); // returns {x1, y1, x2, y2}
  const padding = 50;

//cy.fit(); // Zooms and pans to show everything
cy.fit(cy.elements(), 50);
const png64 = cy.png({
  full: false,
  scale: 2,
  bg: exportBg
});

  // Trigger download
  const a = document.createElement('a');
  a.href = png64;
  a.download = 'mindmap.png';
  a.click();

  showToast("✅ Mind map saved as image", "bg-success");
});
document.getElementById('savePdfBtn').addEventListener('click', async function () {
  if (!cy) return showErrorModal("❌ No mind map loaded");

  showSpinner("Generating PDF...", 30);

  setTimeout(async () => {
    // Set background based on theme
    const bgColor = (currentTheme === 'minimal-dark') ? '#000000' : '#ffffff';

    // Get graph bounds
    const bounds = cy.extent(); // {x1, y1, x2, y2}
    const padding = 50;

    const width = bounds.x2 - bounds.x1 + padding * 2;
    const height = bounds.y2 - bounds.y1 + padding * 2;

    // Export PNG with clipping and background
    const png64 = cy.png({
      full: false,
      scale: 2,
      bg: bgColor,
      output: {
        width,
        height
      },
      clipping: {
        x: bounds.x1 - padding,
        y: bounds.y1 - padding,
        width,
        height
      }
    });

    // Create PDF with matching dimensions
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({
      orientation: "landscape",
      unit: "px",
      format: [width, height]
    });

    doc.addImage(png64, 'PNG', 0, 0, width, height);
    doc.save('mindmap.pdf');

    hideSpinner();
    showToast("📄 Mind map saved as PDF", "bg-success");
  }, 300);
});

//manual input
 document.addEventListener("DOMContentLoaded", function () {
    const icon = document.querySelector(".edit-icon");
    const textarea = document.getElementById("manualTextInput");

    if (icon && textarea) {
      icon.addEventListener("click", () => {
        textarea.focus();
      });
    }
  });
// ---- Attach event to the deleteSelected button ----
function deleteCurrentlySelectedElements() {
  const selected = cy.$(':selected').union(cy.$(':selected').connectedEdges());
  if (selected.length === 0) return;

  const json = selected.jsons(); // Save state
  deletedStack.push(json);
  selected.remove();
  updateUndoButtonState(); // Update undo button state after delete

   // ✅ Reapply curves if concentric layout is active
  if (currentLayout === 'concentric') {
    styleLeafEdgesSlightCurve();
  }
}

function addIconToSelectedNode() {
    if (cy && selectedNode) {
        const currentLabel = selectedNode.data('label') || '';
        if (!currentLabel.includes('🔥')) {
            selectedNode.data('label', '🔥 ' + currentLabel);
            document.getElementById('nodeSummary').textContent = selectedNode.data('label');
            document.getElementById('nodeEditInput').value = selectedNode.data('label');
        }
    }
}

document.getElementById('undoDeleteBtn').addEventListener('click', function () {
    if (deletedStack.length === 0) return;

    const lastDeleted = deletedStack.pop();
    lastDeleted.forEach(data => {
        cy.add(data);
    });
    showToast("↩️ Undo successful", "bg-info"); // Optional
    updateUndoButtonState();

    // ✅ Re-apply curved edges if current layout is concentric
  if (currentLayout === 'concentric') {
    styleLeafEdgesSlightCurve();
  }
});

function showToast(message, color = 'bg-primary') {
  const toastEl = document.getElementById('toastContainer');
  const toastMsg = document.getElementById('toastMessage');
  toastMsg.textContent = message;
  toastEl.className = `toast align-items-center text-white ${color} border-0`;
  const bsToast = new bootstrap.Toast(toastEl);
  bsToast.show();
}

function updateUndoButtonState() {
    const undoBtn = document.getElementById('undoDeleteBtn');
    undoBtn.disabled = deletedStack.length === 0;
}

function resetLeafEdgeStyle() {
  const leafNodes = cy.nodes().filter(n => n.outgoers('node').length === 0);
  const leafEdges = leafNodes.incomers('edge');
  leafEdges.removeStyle(); // reverts to stylesheet defaults
   cy.edges().forEach(edge => {
    edge.removeStyle('curve-style');
    edge.removeStyle('control-point-step-size');
    edge.removeStyle('control-point-distances');
  });
}

function styleLeafEdgesSlightCurve() {
  const leafNodes = cy.nodes().filter(n => n.outgoers('node').length === 0);
  const leafEdges = leafNodes.incomers('edge');

  leafEdges.forEach(edge => {
    if (edge.target().data('level') !== 1) {
      edge.style({
        'curve-style': 'unbundled-bezier',
        'control-point-distances': [-70], // unbundled uses array, not singular
        'control-point-weights': [0.5],   // same here
        'width': 2
      });
    } else {
      // Optional: make first-child edges straight
      edge.style({
        'curve-style': 'straight',
        'width': 2
      });
    }
  });
}

function applyLayout(layoutName) {
  currentLayout = layoutName;
 // Disable Add Node & Rearrange only for circle/concentric
  const addNodeBtn = document.getElementById('addNodeBtn');
  const reassignBtn = document.getElementById('reassignParentBtn');

  if ( layoutName === 'concentric') {
    addNodeBtn.disabled = true;
    reassignBtn.disabled = true;
  } else {
    addNodeBtn.disabled = false;
    reassignBtn.disabled = false;
  }
  // Clear any curved edge bypasses/classes first
  resetLeafEdgeStyle();

  // If rearranging changed structure/levels, refresh styles
  if (rearrangeFlag === true) {
    updateNodeLevelsFromRoot();
    const updatedStyle = generateDynamicLevelStyles(cy.elements());
    cy.style().fromJson(updatedStyle).update();
    rearrangeFlag = false;
  }

  let options = {
    name: layoutName,
    animate: true,
    fit: true,
    padding: 30
  };

  switch (layoutName) {
    case 'dagre':
  // Set logical dimensions for layout
  cy.nodes().forEach(node => {
  node.json({
    data: {
      ...node.data(),
      width: 300,
      height: 80
    },
    style: {
      width: 300,
      height: 50,
      'font-size': 14,
      'text-wrap': 'wrap',
      'text-max-width': 180
    }
  });
});
  // Layout options
  options = {
    name: 'dagre',
    nodeDimensionsIncludeLabels: false,
    rankDir: 'LR',
    nodeSep: 50,
    edgeSep: 20,
    rankSep: 50,
    animate: false,
    fit: true,
    padding: 30
  };
  break;

    case 'breadthfirst':
     cy.nodes().forEach(node => {
    node.style({
      'width': 'label',
      'height': 'label',
      'text-wrap': 'wrap',
      'text-max-width': 180,
      'font-size': 14
    });
  });
      options = {
        ...options,

           directed: true,
    spacingFactor: 1.0, // increase to reduce overlap
    nodeDimensionsIncludeLabels: true,
    circle: false,
    padding: 50,
    animate: true,
    animationDuration: 500
      };
      break;

    case 'concentric': {
     cy.nodes().forEach(node => {
    node.style({
      'width': 'label',
      'height': 'label',
      'text-wrap': 'wrap',
      'text-max-width': 180,
      'font-size': 12
    });
  });
      // (Consider maxLevel-based concentric; for now use your placeholder)
      options = {
        ...options,
        minNodeSpacing: 30,
        concentric: n => 0.3 - (n.data('level') || 0),
        levelWidth: () => 1
      };
      break;
    }

    case 'circle':
     cy.nodes().forEach(node => {
    node.style({
      'width': 'label',
      'height': 'label',
      'text-wrap': 'wrap',
      'text-max-width': 180,
      'font-size': 12
    });
  });
      options = {
        ...options,
        avoidOverlap: true,
        spacingFactor: 0.6,
        padding: 10,
        startAngle: (3 / 2) * Math.PI,
        clockwise: true
      };
      break;

    case 'tree':  // Dagre BT
      options = {
        ...options,
        name: 'dagre',
        rankDir: 'BT',
        nodeDimensionsIncludeLabels: true,
        spacingFactor: 1.2,
        padding: 30,
        animationDuration: 800
      };
      break;

    case 'splitTree':
      applySplitTreeLayout(cy);
      break;

    default:
      // keep base
      break;
  }
if (layoutName === 'dagre') {
  applyCustomDagreLayout(cy);
} else if (layoutName === 'splitTree') {
  // do nothing here — already applied
}else {
  const layout = cy.layout(options);
  layout.run();
}

  document.getElementById("layout-label").textContent =
    "Layout: " + capitalizeLayoutName(layoutName);
// Apply styles only if layout is NOT dagre
if (layoutName !== 'dagre') {
  const styles = generateDynamicLevelStyles(cy.elements());
  cy.style().fromJson(styles).update();
}
  updateEdgeColor(currentEdgeColor);
updateFontColor(currentFontColor );
  refreshEdgeStyles(currentLayout);
  applyTheme(currentTheme);

  cy.one('layoutstop', () => {
    // Apply curved leaf edges only in concentric
    if (layoutName === 'concentric') {
      styleLeafEdgesSlightCurve();
    }
    smartPositioningFullscreen(layoutName);
  });
    addNodeBtn.classList.remove('active');
    reassignBtn.classList.remove('active');

}

function smartPositioningFullscreen(layoutName) {
  const root = cy.nodes().filter(n => n.data('level') === 0)[0];
  const padding = 60;
  if (!root) {
    cy.fit(null, padding);
    return;
  }
  // Step 1: Zoom to fit graph
  cy.fit(null, padding);

  // Step 2: Wait a bit, then adjust pan
  setTimeout(() => {
    const cyWidth = cy.width();
    const cyHeight = cy.height();
    const zoom = cy.zoom();

    // Use model position
    const rootPos = root.position();

    // Calculate how much we need to pan to place root in center
    let desiredX = cyWidth / 2;
    let desiredY = cyHeight / 2;

    // Layout-specific tweaks
    if (layoutName === 'breadthfirst') {
      desiredY = 50; // move root near top
    } else if (layoutName === 'circle') {
        root.position({ x: desiredX, y: desiredY });
    }else if (layoutName == 'dagre') {
      desiredX -= 200; //
    }
    // Calculate pan required to move root to desired screen position
    const pan = {
      x: desiredX - rootPos.x * zoom,
      y: desiredY - rootPos.y * zoom
    };

    cy.animate({
      pan: pan,
      duration: 400
    });
  }, 100);
//   cy.fit();
}

function createDeleteButtonForNode(node) {
  removeDeleteButtonForNode(node);

 if (uiInterferenceDisabled) return;

// Hide delete icon if it's the root node
 if (node.data('level') === 0 ) return;
  const pos = node.renderedPosition();
  const cyContainer = document.getElementById('cy');

  deleteBtn = document.createElement('div');
  deleteBtn.className = 'delete-node-btn';
  deleteBtn.style.position = 'absolute';
  deleteBtn.style.left = `${pos.x + 10}px`;
  deleteBtn.style.top = `${pos.y - 10}px`;

  // Inline SVG
  deleteBtn.innerHTML = `
    <svg xmlns="http://www.w3.org/2000/svg" width="25" height="25" viewBox="0 0 24 24"
         fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
         class="delete-icon-svg">

      <polyline points="3 6 5 6 21 6"></polyline>
      <path d="M19 6l-2 14H7L5 6"></path>
      <path d="M10 11v6"></path>
      <path d="M14 11v6"></path>
      <path d="M9 6V4h6v2"></path>
    </svg>`;

  deleteBtn.querySelector('.delete-icon-svg').setAttribute('stroke', '#00bfff');
  cyContainer.appendChild(deleteBtn);

  deleteBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    e.preventDefault();
    cy.elements().unselect();
    node.select();
    deleteCurrentlySelectedElements();
    removeDeleteButtonForNode(node);
  });
}

function removeDeleteButtonForNode() {
  if (deleteBtn && deleteBtn.parentNode) {
    deleteBtn.parentNode.removeChild(deleteBtn);
    deleteBtn = null;
  }
}
function capitalizeLayoutName(name) {
  return name.charAt(0).toUpperCase() + name.slice(1);
}
function toggleUIInterference(disabled) {
  uiInterferenceDisabled = disabled;

  if (disabled) {
    cy.off('tap', 'node', showNodeInfograph);  //  Remove handler
    document.querySelectorAll('.delete-node-btn, .delete-icon-svg').forEach(icon => {
      icon.style.pointerEvents = 'none';
      icon.style.opacity = '0.3';
    });
  } else {
    // ✋ First remove any previous to prevent duplicates
    cy.off('tap', 'node', showNodeInfograph);
    cy.on('tap', 'node', showNodeInfograph);

    document.querySelectorAll('.delete-node-btn, .delete-icon-svg').forEach(icon => {
      icon.style.pointerEvents = 'auto';
      icon.style.opacity = '1';
    });
  }
}

function enableReassignMode(cy, reassignParentBtn, reassignHint, showToast, deletedStack) {

  let reassignMode = false;
  let nodeToMove = null;
  let newParent = null;
rearrangeFlag = true;
  const confirmBtn = document.getElementById('confirmReassignBtn');
  const cancelBtn = document.getElementById('cancelReassignBtn');
  const confirmControls = document.getElementById('reassignConfirmControls');

function isDescendant(node, potentialChild) {
  let queue = [node];
  while (queue.length > 0) {
    let current = queue.shift();
    if (current.id() === potentialChild.id()) {
      return true;
    }
    queue.push(...current.outgoers('node'));
  }
  return false;
}
  function reset() {
    cy.elements().unselect().removeClass('highlighted');
    nodeToMove = null;
    newParent = null;
    reassignMode = false;
    confirmControls.classList.add('d-none');
    reassignHint.textContent = '';
    reassignParentBtn.classList.remove('active');
    cy.container().style.cursor = 'default';
    toggleUIInterference(false);
    setButtonsDisabled(false);
    hideReassignWarning()
  }

  reassignParentBtn.addEventListener('click', () => {
    reassignMode = !reassignMode;
    nodeToMove = null;
    newParent = null;

    if (reassignMode) {
          hideReassignWarning();
      confirmControls.classList.remove('d-none');
      showToast('Reassign mode ON: Click the node you want to move, then click the new parent node.');
      reassignHint.textContent = 'Click the node to move.';
      reassignParentBtn.classList.add('active');
      cy.container().style.cursor = 'crosshair';
      toggleUIInterference(true);
      setButtonsDisabled(true);

    } else {
      reset();
    }
  });

  cy.on('tap', 'node', function (evt) {
    if (!reassignMode) return;
    const clickedNode = evt.target;

    if (!nodeToMove) {
      nodeToMove = clickedNode;
      nodeToMove.select().addClass('highlighted');
      reassignHint.textContent = `Selected node "${nodeToMove.data('label')}". Now click the new parent node.`;
      showToast(`Selected node "${nodeToMove.data('label')}". Now click the new parent node.`);
    } else if (!newParent) {
      if (clickedNode.id() === nodeToMove.id()) {
        showErrorModal('Invalid parent (cannot assign to itself). Please choose another node.');
        return;
      }
      newParent = clickedNode;
      newParent.select().addClass('highlighted');
      reassignHint.textContent = `Ready to reassign "${nodeToMove.data('label')}" under "${newParent.data('label')}". Click ✅ Confirm or ❌ Cancel.`;
      showToast(`Ready to reassign "${nodeToMove.data('label')}" under "${newParent.data('label')}".`);
    }
  });
confirmBtn.addEventListener('click', () => {
  if (!nodeToMove || !newParent) return;
//Root node cant move
if (nodeToMove.data('level') === 0) {
     showReassignWarning('⚠️ Root node cannot be reassigned..');
  return;
}
  // Prevent circular parenting
  if (newParent.outgoers('node').some(n => n.id() === nodeToMove.id())) {
     showReassignWarning('Invalid: Circular relationship detected.');
    return;
  }

  if (isDescendant(nodeToMove, newParent)) {
    showReassignWarning('Invalid operation: Cannot assign a node as parent of its own descendant.');
     return;
    }

  const parentLevel = newParent.data('level') || 0;
  const newLevel = parentLevel + 1;

  // ❌ Check max depth BEFORE edge creation
  if (newLevel > 5) {
     showReassignWarning('⚠️ Cannot assign: Maximum depth level (5) reached.');
  animateInvalidNode(newParent);
  return;
//    showToast('⚠️ Cannot assign: Maximum depth level (5) reached.');
//    return;
  }

  // ✅ Safe to reassign - remove old edges
  const previousParent = nodeToMove.incomers('node').first();
  const incomingEdges = nodeToMove.incomers('edge');
  incomingEdges.remove();

  // ✅ Add new edge (link)
  cy.add({
    group: 'edges',
    data: {
      id: `edge-${newParent.id()}-${nodeToMove.id()}`,
      source: newParent.id(),
      target: nodeToMove.id()
    },
    position: {
    x: newParent.position('x') + 40,  // offset on X
    y: newParent.position('y') + 40   // offset on Y
  }
  });

//  // ♻️ Track for undo
//  deletedStack.push({
//    type: 'reassign',
//    movedNodeId: nodeToMove.id(),
//    oldParentId: previousParent.id(),
//    newParentId: newParent.id()
//  });

  // 🧠 Update level and font size
  updateNodeAndDescendantsLevelWithFontSize(cy, nodeToMove, newLevel);

  // 🎨 Reapply styles
  const updatedStyle = generateDynamicLevelStyles(cy.elements());
  cy.style().fromJson(updatedStyle).update();
  showToast(`Moved "${nodeToMove.data('label')}" under "${newParent.data('label')}".`);
  reset();
  refreshEdgeStyles(currentLayout);
  applyTheme(currentTheme);
  applyLayout(currentLayout);
  });

  cancelBtn.addEventListener('click', () => {
    showToast('Reassign cancelled.');
    reset();
  });
}

function showNodeInfograph(evt) {
  selectedNode = evt.target;
  const originalTarget = evt.originalEvent.target;
  if (
    originalTarget.classList.contains('delete-node-btn') ||
    originalTarget.closest('.delete-node-btn')
  ) {
    return; // Don't trigger infograph
  }

  const summary = selectedNode.data('label') || 'No Summary';
  const incomingEdges = selectedNode.incomers('edge');
  const heading = incomingEdges.length > 0
    ? incomingEdges[0].source().data('label') || 'No Heading'
    : 'Root Node';

  document.getElementById('nodeInfoModalLabel').textContent = heading;
  document.getElementById('nodeSummary').textContent = summary;

  // Show view mode, hide edit mode
  document.getElementById('nodeSummary').classList.remove('d-none');
  document.getElementById('nodeEditInput').classList.add('d-none');
  document.getElementById('save-node-button').classList.add('d-none');
  document.getElementById('edit-node-button').classList.remove('d-none');

  // Initialize modal once and reuse
  if (!nodeInfoModal) {
    nodeInfoModal = new bootstrap.Modal(document.getElementById('nodeInfoModal'));
  }
  nodeInfoModal.show();
}

function cleanupReassignUI() {
  reassignMode = false;
  nodeToReassign = null;
  newParentCandidate = null;
  toggleUIInterference(false);
  document.getElementById('reassignHint').textContent = '';
  document.getElementById('reassignConfirmControls').classList.add('d-none');
  cy.elements().unselect();
}
function updateNodeLevelClass(node, newLevel) {
    const oldClasses = node.classes();
    oldClasses.forEach(cls => {
        if (cls.startsWith('level-')) node.removeClass(cls);
    });

    node.data('level', newLevel);
    node.addClass(`level-${newLevel}`);
}
function recalculateLevels(rootNode, baseLevel = 0) {
    const visited = new Set();
    const queue = [{ node: rootNode, level: baseLevel }];

    while (queue.length > 0) {
        const { node, level } = queue.shift();

        if (visited.has(node.id())) continue;
        visited.add(node.id());

        updateNodeLevelClass(node, level);

        node.outgoers('node').forEach(child => {
            queue.push({ node: child, level: level + 1 });
        });
    }
}
function updateNodeLevelsFromRoot(rootId = null) {
  let root;
  if (rootId) {
    root = cy.getElementById(rootId);
  } else {
    // Try explicit known level-0 node first
    root = cy.nodes('[level = 0]')[0];
    if (!root || root.empty()) {
      // fallback: indegree
      root = cy.nodes().filter(n => n.indegree() === 0)[0];
    }
  }

  if (!root || root.empty()) {
    console.warn('updateNodeLevelsFromRoot: no root found');
    return;
  }

  const visited = new Set();
  let assignCount = 0;

  function assignLevel(node, level) {
    node.data('level', level);
    visited.add(node.id());
    assignCount++;

    // remove existing level-* classes
    node.classes().forEach(cls => {
      if (cls.startsWith('level-')) node.removeClass(cls);
    });
    node.addClass(`level-${level}`);

    node.outgoers('node').forEach(child => {
      if (!visited.has(child.id())) {
        assignLevel(child, level + 1);
      }
    });
  }

  assignLevel(root, 0);
}
function updateNodeAndDescendantsLevelWithFontSize(cy, node, newLevel) {
  if (!node?.isNode?.() || node.removed()) {
    console.warn('updateNodeAndDescendantsLevelWithFontSize: invalid node');
    return;
  }

  const queue = [{ node, level: newLevel }];
  let assignCount = 0;

  while (queue.length > 0) {
    const { node: current, level } = queue.shift();
    assignCount++;

    const clampedLevel = Math.min(level, 5);
    current.data('level', clampedLevel);

    // strip old level classes
    current.classes().forEach(cls => {
      if (/^level-\d+$/.test(cls)) current.removeClass(cls);
    });
    current.addClass(`level-${clampedLevel}`);

    // font size by label length
    const labelLen = current.data('label')?.length || 0;
    const fontSize = Math.max(10, 20 - Math.sqrt(labelLen) * 1.2);
    current.data('fontSize', fontSize);

    current.outgoers('node').forEach(child => {
      queue.push({ node: child, level: clampedLevel + 1 });
    });
  }

}
function showReassignWarning(message) {
  const warning = document.getElementById('reassignWarning');
  warning.textContent = message;
  warning.classList.remove('d-none');
}
function hideReassignWarning() {
  const warning = document.getElementById('reassignWarning');
  warning.classList.add('d-none');
}
function animateInvalidNode(node) {
  // Save original background color if not already saved
  if (!node.data('originalColor')) {
    node.data('originalColor', node.style('background-color'));
  }

  // Animate to red
  node.animate({
    style: { 'background-color': '#ff4d4d' }
  }, {
    duration: 300,
    complete: () => {
      // Animate back to original color
      node.animate({
        style: { 'background-color': node.data('originalColor') }
      }, { duration: 300 });
    }
  });
}
function resetAddNode() {
  addMode = false;
  rearrangeFlag = false;
  parentForNewNode = null;

  const addNodeBtn = document.getElementById('addNodeBtn');
  addNodeBtn?.classList.remove('active');

  const addNodeHint = document.getElementById('addNodeHint');
  addNodeHint?.classList.add('d-none');

  const addNodeModal = document.getElementById('addNodeModal');
  const modalInstance = bootstrap.Modal.getInstance(addNodeModal);
  modalInstance?.hide();
//  cleanupModals();
  cy.container().style.cursor = 'default';

  toggleUIInterference(false);
  setButtonsDisabled(false);
}
function enableAddNodeMode(cy, addNodeBtn, showToast) {
    rearrangeFlag = true;
  const addNodeModal = document.getElementById('addNodeModal');
  const newNodeLabelInput = document.getElementById('newNodeLabel');
  const confirmAddNodeBtn = document.getElementById('confirmAddNodeBtn');

    function openAddNodeModal() {
      const modal = new bootstrap.Modal(document.getElementById('addNodeModal'));
      modal.show();
      newNodeLabelInput.value = '';
      setTimeout(() => newNodeLabelInput.focus(), 300); // delay ensures focus after fade-in
    }

    function closeAddNodeModal() {
      const modalEl = document.getElementById('addNodeModal');
      const modalInstance = bootstrap.Modal.getInstance(modalEl);
      if (modalInstance) {
        modalInstance.hide();
//          cleanupModals();

      }
    }
    if (!addNodeBtn.dataset.listenerAttached) {
   addNodeBtn.addEventListener('click', () => {
           addMode = !addMode;

        parentForNewNode = null;
        if (addMode) {
          showToast('Add Node mode ON: Click a parent node to add a child node.');
          addNodeBtn.classList.add('active');
          cy.container().style.cursor = 'crosshair';
           toggleUIInterference(true);
           setButtonsDisabled(true);
          document.getElementById('addNodeHint')?.classList.remove('d-none');

        } else {
          showToast('Add Node mode OFF');
          addNodeBtn.classList.remove('active');
          cy.container().style.cursor = 'default';
          document.getElementById('addNodeHint')?.classList.add('d-none');
          resetAddNode()
        }
      });
        addNodeBtn.dataset.listenerAttached = 'true';
      }


document.getElementById('cancelAddNodeBtn').addEventListener('click', () => {
  addMode = false;
  parentForNewNode = null;
  addNodeBtn.classList.remove('active');
  cy.container().style.cursor = 'default';
  toggleUIInterference(false);
  setButtonsDisabled(false);
resetAddNode()
  showToast('Add Node mode cancelled.');
  document.getElementById('addNodeHint')?.classList.add('d-none');
});

  cy.on('tap', 'node', (evt) => {
    if (!addMode) return;
    parentForNewNode = evt.target;
    showToast(`Selected parent node: "${parentForNewNode.data('label')}". Enter label for new node.`);
    openAddNodeModal();
  });
  confirmAddNodeBtn.addEventListener('click', () => {
  const label = newNodeLabelInput.value.trim();
  if (!label) {
    showErrorModal('Node label cannot be empty.');
    document.getElementById('addNodeHint')?.classList.add('d-none');
    return;
  }

  if (!parentForNewNode?.isNode?.() || parentForNewNode.removed()) {
    showErrorModal('Select a valid parent node first.');
    return;
  }

 // --- Parent snapshot ---
  const parentLevel = parentForNewNode.data('level') || 0;


  // --- Create ID & temp level ---
  const newId = `node-${Date.now()}`;
  const newLevelTemp = Math.min(parentLevel + 1, 5);
  const offset = 40;

  // --- Add node + edge ---
  cy.batch(() => {
    cy.add({
      group: 'nodes',
      data: {
        id: newId,
        label,
        level: newLevelTemp, // temp; real levels recomputed below
        fontSize: Math.max(10, 20 - Math.sqrt(label.length) * 1.2)
      },
      position: {
        x: parentForNewNode.position('x') + offset,
        y: parentForNewNode.position('y') + offset
      }
    });

    cy.add({
      group: 'edges',
      data: {
        id: `edge-${parentForNewNode.id()}-${newId}`,
        source: parentForNewNode.id(),
        target: newId
      }
    });
  });

  const newNode = cy.$id(newId);

    // --- Recompute ALL levels NOW (must be before style regen) ---
  updateNodeLevelsFromRoot();


  // --- Update styles AFTER levels updated ---
  const updatedStyle = generateDynamicLevelStyles(cy.elements());
  cy.style().fromJson(updatedStyle).update();

  // Theme (colors, fonts, etc.)
  applyTheme(currentTheme);

  // Run layout
  applyLayout(currentLayout);

  // Post-layout log & edge curve refresh
  cy.one('layoutstop', () => {

       // Curved leaf edges only if concentric
    refreshEdgeStyles(currentLayout);

    console.groupEnd();
  });

  // UI feedback
  showToast(`Added node "${label}" under "${parentForNewNode.data('label')}".`);

  toggleUIInterference(false);
  setButtonsDisabled(false);
  closeAddNodeModal();

  // Reset add mode
  addMode = false;
  addNodeBtn.classList.remove('active');
  cy.container().style.cursor = 'default';
  document.getElementById('addNodeHint')?.classList.add('d-none');
});
  // Close modal helper
  window.closeAddNodeModal = closeAddNodeModal;
  resetAddNode()
}

function applyTheme(mode) {
    currentTheme = mode;

    if (!cy) {
        console.error("Cytoscape instance (cy) is not initialized!");
        return;
    }

    // ---------------- Base Styles ----------------
    let baseStyles = getBaseStyles ? getBaseStyles() : [];

    // Make nodes hollow for minimal themes
    if (mode === 'minimal-light' || mode === 'minimal-dark') {
        baseStyles = baseStyles.map(s => {
            if (s.selector === 'node') {
                return {
                    ...s,
                    style: {
                        ...s.style,
                        'background-color': 'transparent',
                        'background-opacity': 0.01, // tiny opacity so nodes render
                        'border-width': 0
                    }
                }
            }
            return s;
        });
    }

    // ---------------- Theme-Specific Styles ----------------
    let themeStyles = [];
    let bgColor = '#fff';
    let textColor = '#111';

    if (mode === 'colored') {
        textColor = '#111';
        bgColor = '#fff';
        // Dynamic per-level border colors & labels
        if (typeof generateDynamicLevelStyles === 'function') {
            themeStyles = generateDynamicLevelStyles(cy.elements());
        }
        // Color edges based on source node
        if (typeof applyEdgeColorsByNodeLevel === 'function') {
            applyEdgeColorsByNodeLevel(cy);
        }
    } else if (mode === 'minimal-light' || mode === 'minimal-dark') {
        textColor = mode === 'minimal-light' ? '#111' : '#eee';
        bgColor = mode === 'minimal-light' ? '#fff' : '#111';

        themeStyles = [
            {
                selector: 'node',
                style: {
                    'label': 'data(label)',
                    'font-size': 'data(fontSize)',
                    'font-family': 'Trebuchet MS,Verdana',

//                    'font-weight': (ele) => levelColors?.[ele.data('level')]?.fontWeight || '500',
                    'text-wrap': 'wrap',
                    'text-max-width': 120,
                    'text-valign': 'center',
                    'text-halign': 'center',
                    'shape': 'roundrectangle',
                    'width': 'label',
                    'height': 'label',
                    'padding-left': 10,
                    'padding-right': 10,
                    'padding-top': 6,
                    'padding-bottom': 6,
                    'background-color': 'transparent',
                    'background-opacity': 0.01,
                    'border-width': 0,
                    'color': textColor
                }
            },
            {
                selector: 'edge',
                style: {
                    'curve-style': 'bezier',
                    'control-point-step-size': 30,
                    'width': 1.5,
                    'line-color': '#d95f02',
                    'target-arrow-shape': 'none'
                }
            }
        ];

        // Optionally color edges based on node level
        if (typeof applyEdgeColorsByNodeLevel === 'function') {
            applyEdgeColorsByNodeLevel(cy);
        }
    }

    // ---------------- Apply Styles ----------------
    cy.style().fromJson([...baseStyles, ...themeStyles]).update();

    // ---------------- Apply Animations ----------------
    if (typeof attachAnimations === 'function') {
        attachAnimations(cy);
    }

    // ---------------- Container Background ----------------
    document.getElementById('cy').style.backgroundColor = bgColor;
}


//submit with json

function refreshEdgeStyles() {
  resetLeafEdgeStyle();           // clear bypass/class
  if (currentLayout === 'concentric') styleLeafEdgesSlightCurve();
}

function setButtonsDisabled(state) {
  // Disable only buttons with the shared class, not all buttons
  const buttons = document.querySelectorAll('.disable-during-mode');
  buttons.forEach(btn => {
    btn.disabled = state;
  });
}
//Tool-tip
document.addEventListener('DOMContentLoaded', function () {
  const tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'));
  tooltipTriggerList.forEach(function (tooltipTriggerEl) {
    new bootstrap.Tooltip(tooltipTriggerEl);
  });
});
// Tout modal
document.addEventListener('DOMContentLoaded', () => {
  const modal = document.querySelector('#helpTourModal .modal-dialog');

  let isDragging = false;
  let offsetX = 0;
  let offsetY = 0;

  modal.addEventListener('mousedown', (e) => {
    isDragging = true;
    const rect = modal.getBoundingClientRect();
    offsetX = e.clientX - rect.left;
    offsetY = e.clientY - rect.top;
    modal.style.position = 'absolute';
    modal.style.margin = '0';
  });

  document.addEventListener('mousemove', (e) => {
    if (isDragging) {
      modal.style.left = `${e.clientX - offsetX}px`;
      modal.style.top = `${e.clientY - offsetY}px`;
    }
  });

  document.addEventListener('mouseup', () => {
    isDragging = false;
  });
});

document.addEventListener('DOMContentLoaded', () => {
  const carousel = bootstrap.Carousel.getOrCreateInstance(document.querySelector('#tourCarousel'));

  document.getElementById('nextStepBtn').addEventListener('click', () => {
    carousel.next();
  });
document.getElementById('prevStepBtn').addEventListener('click', () => {
    carousel.prev();
  });
});
function showHelpTour() {
  const tourModal = new bootstrap.Modal(document.getElementById('helpTourModal'));
  tourModal.show();
}

function toggleSidebarArrow() {
  const sidebarElement = document.getElementById('sideControls');
  const toggleBtn = document.getElementById('sidebarToggleArrow');

  const isHidden = sidebarElement.classList.toggle('hidden-sidebar');

  toggleBtn.innerHTML = isHidden ? '▶' : '◀';
}

function updateEdgeColor(color) {
  cy.style()
    .selector('edge')
    .style('line-color', color)
    .update();
}

document.querySelectorAll('.color-swatch').forEach(swatch => {
  swatch.addEventListener('click', function () {
    const type = this.getAttribute('data-type');
    const color = this.getAttribute('data-color');

    // Remove 'selected' class from all swatches of this type
    document.querySelectorAll(`.color-swatch[data-type="${type}"]`).forEach(s => {
      s.classList.remove('selected-color');
      s.innerHTML = ''; // Remove checkmark if any
    });

    // Add 'selected' class to clicked swatch
    this.classList.add('selected-color');
    this.innerHTML = '✔'; // Add checkmark

    // Apply color
    if (type === 'edge') {
      currentEdgeColor = color;
      cy.style()
        .selector('edge')
        .style('line-color', currentEdgeColor)
        .update();
    } else if (type === 'font') {
      currentFontColor = color;
      cy.style()
        .selector('node')
        .style('color', currentFontColor)
        .update();
    }

    // Close dropdown
    const dd = bootstrap.Dropdown.getInstance(document.getElementById('customizeDropdown'));
    if (dd) {
        dd.hide();
//      cleanupModals();

    }
  });
});

function updateFontColor(color) {
  cy.style()
    .selector('node')
    .style('color', color)
    .update();
}


function exportToFreeplane(rootNode) {
  const xmlContent = `<?xml version="1.0" encoding="UTF-8"?>
  <map version="1.0.1">
    ${generateFreeplaneXML(rootNode)}
  </map>`;

  const blob = new Blob([xmlContent], { type: "text/xml" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "mindmap.mm";
  a.click();
  URL.revokeObjectURL(url);
}
function generateFreeplaneXML(node) {
  // Escape XML special characters in node name
  const escapeXml = (unsafe) =>
    unsafe.replace(/[<>&'"]/g, (c) => {
      switch (c) {
        case '<': return '&lt;';
        case '>': return '&gt;';
        case '&': return '&amp;';
        case '\'': return '&apos;';
        case '"': return '&quot;';
      }
    });

  let xml = `<node TEXT="${escapeXml(node.name)}">`;

  if (node.children && node.children.length > 0) {
    for (const child of node.children) {
      xml += generateFreeplaneXML(child);
    }
  }

  xml += `</node>`;
  return xml;
}

document.getElementById('saveFreeplaneBtn').addEventListener('click', () => {
//  if (!mindmapJsonRoot) {
 if (!cy || cy.nodes().length === 0) {
   showErrorModal("❌ No mind map available");
    return;
  }
  mindmapJsonRoot = convertCyToJson(cy); // Convert current Cyto structure into a tree
  exportToFreeplane(mindmapJsonRoot);
    showToast("✅ Mind map saved as Freeplane (.mm) file", "bg-success");

});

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
function resetMindMap() {
  mapGenerated = false;
  selectedFileInput = '';
    resetUIControls();
    resetAddNode();
  // Clear preview text area
  const previewArea = document.getElementById('textPreviewArea');
  if (previewArea) previewArea.value = '';

  // Clear manual text input validation error
//  document.getElementById('manualTextInput')?.classList.remove('is-invalid');
      document.getElementById('manualTextInput').value = '';

  // Clear all file inputs
  ['uploadText', 'uploadPDF', 'uploadDoc', 'uploadJson', 'uploadFreeplane'].forEach(id => {
    const input = document.getElementById(id);
    if (input) input.value = '';
  });

  // Clear file name display
  const fileNameDisplay = document.getElementById('fileNameDisplay');
  if (fileNameDisplay) fileNameDisplay.textContent = '';

  // Clear Cytoscape container and destroy instance
  const cyContainer = document.getElementById('cy');
  if (cyContainer) cyContainer.innerHTML = '';
  if (window.cy && typeof window.cy.destroy === 'function') {
    window.cy.destroy();
    window.cy = null;
  }
addMode = false;
reassignMode =false;
 nodeToMove = null;
 newParentCandidate = null;
currentEdgeColor = '#ccc'; // default or initial color
currentFontColor =	'#000';

}

function resetMindMapWithRoot(rootNode) {
  if (window.cy) {
    cy.elements().remove();
    cy.add(rootNode);
    cy.layout({
      name: 'circle',
      directed: true,
      spacingFactor: 1.2
    }).run();
    cy.center(cy.getElementById(rootNode.data.id));
  }
}

function showErrorModal(message) {
  const modalBody = document.getElementById('errorModalBody');
  modalBody.textContent = message;

  const errorModalEl = document.getElementById('errorModal');
  const modal = new bootstrap.Modal(errorModalEl);
  modal.show();
}

function showMap() {
  const uploadSection = document.getElementById('uploadSection');

  if (uploadSection) {
  document.getElementById('uploadSection').classList.add('d-none');

  } else {
    console.warn('uploadSection not found!');
  }

  const cyWrapper = document.getElementById('cy-wrapper');
  if (cyWrapper) {
    cyWrapper.style.height = '95vh';
  }
}


function resetUIControls() {
  // Reset all buttons
  document.querySelectorAll('.control-button')?.forEach(btn => {
    btn.classList.remove('active');
    btn.disabled = true;
  });

  // Reset cursor and interaction hints
  if (cy) {
  cy.container().style.cursor = 'default';
}

  document.getElementById('addNodeHint')?.classList.add('d-none');

  // Reset interaction modes
  addMode = false;
  rearrangeMode = false;
  parentForNewNode = null;

  document.querySelectorAll('.modal.show')?.forEach(modal => {
    bootstrap.Modal.getInstance(modal)?.hide();

  });
//    cleanupModals();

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

function buildTreeFromCy() {
  const nodes = cy.nodes();
  const edges = cy.edges();

  // Build a map of ID to node data
  const nodeMap = {};
  nodes.forEach(n => {
    nodeMap[n.id()] = {
      id: n.id(),
      name: n.data('label'),
      children: []
    };
  });

  // Create parent-child relationships
  edges.forEach(e => {
    const parent = e.data('source');
    const child = e.data('target');
    if (nodeMap[parent] && nodeMap[child]) {
      nodeMap[parent].children.push(nodeMap[child]);
    }
  });

  // Find root node (no incoming edges)
  const childIds = new Set(edges.map(e => e.data('target')));
  const rootNode = nodes.find(n => !childIds.has(n.id()));

  return nodeMap[rootNode.id()];
}

document.getElementById('saveJsonBtn').addEventListener('click', () => {
  if (!cy || cy.nodes().length === 0) {
    showErrorModal("❌ No mind map available");
    return;
  }

  const liveTree = buildTreeFromCy();
  exportJson(liveTree);
  showToast("✅ Mind map saved as JSON file", "bg-success");
});
function exportJson(treeData) {
  const jsonStr = JSON.stringify(treeData, null, 2); // formatted for readability
  const blob = new Blob([jsonStr], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = "mindmap.json";
  a.click();

  URL.revokeObjectURL(url); // Clean up
    showToast("✅ Mind map saved as DOCX file", "bg-success");
}
//export as doc

document.getElementById('saveDocnBtn').addEventListener('click', () => {
  if (!cy || cy.nodes().length === 0) {
    alert("No mind map available to export.");
    return;
  }

  const liveTree = buildTreeFromCy(); // build nested tree fresh here

  fetch('/export-docx', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(liveTree)
  })
  .then(response => {
    if (!response.ok) throw new Error("Failed to generate DOCX");
    return response.blob();
  })
  .then(blob => {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mindmap.docx';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  })
  .catch(error => alert("Error exporting DOCX: " + error.message));
});
const disabledExports = ['savePdfBtn', 'saveFreeplaneBtn', 'saveJsonBtn', 'saveDocnBtn'];

disabledExports.forEach(id => {
  const el = document.getElementById(id);
  if (el) {
    el.addEventListener('click', e => {
      e.preventDefault();
      alert('This export option is coming soon!');
    });
  }
});
  function showSignOutModal(event) {
    event.preventDefault(); // Prevent immediate navigation
    document.getElementById('signOutModal').style.display = 'block';
  }

  function closeModal() {
    document.getElementById('signOutModal').style.display = 'none';
  }

  function confirmLogout() {
    window.location.href = "{{ url_for('logout') }}"; // Redirect to logout route
  }
  function applyCustomDagreLayout(cy) {
  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: 'LR', nodesep: 50, ranksep: 50 });
  g.setDefaultEdgeLabel(() => ({}));

  const baseFontSize = 18;
  const padding = 20;       // extra space inside node
  const lineHeight = 18;     // estimated per line height

  // Add nodes with dynamic dimensions based on text
  cy.nodes().forEach(node => {
    const text = node.data('label') || '';

    // Estimate width based on text length (adjust factor as needed)
    let estimatedWidth = Math.min(400, text.length * (baseFontSize * 0.6) + padding);

    // Estimate height: number of lines if wrapped at estimated width
    const approxCharsPerLine = Math.floor(estimatedWidth / (baseFontSize * 0.6));
    const numLines = Math.ceil(text.length / approxCharsPerLine) || 1;
    const estimatedHeight = numLines * lineHeight + padding;

    g.setNode(node.id(), { width: estimatedWidth, height: estimatedHeight });
  });

  // Add edges
  cy.edges().forEach(edge => {
    g.setEdge(edge.source().id(), edge.target().id());
  });

  // Run Dagre layout
  dagre.layout(g);

  // Inject positions and styles into Cytoscape
  g.nodes().forEach(nodeId => {
    const pos = g.node(nodeId);
    const cyNode = cy.getElementById(nodeId);
    cyNode.position({ x: pos.x, y: pos.y });

    // Apply the same dynamic dimensions to Cytoscape node style
    cyNode.style({
      width: pos.width,
      height: pos.height,
      'text-wrap': 'wrap',
      'text-max-width': pos.width - padding,
      'font-size': baseFontSize
    });
  });

  // Center the view without locking layout
  cy.center();
  cy.fit(cy.elements(), 50);
}

function applySplitTreeLayout(cy) {
  const baseNodeWidth = 200;       // base width
  const baseNodeHeight = 50;       // base height
  const baseHorizontalSpacing = 250; // base spacing between levels
  const verticalPadding = 20;

  const rootNode = cy.nodes().filter(n => n.data('level') === 0)[0];
  if (!rootNode) return;

  const container = cy.container();
  const centerX = container.clientWidth / 2;
  const centerY = container.clientHeight / 2;

  // Set root at center
  rootNode.position({ x: centerX, y: centerY });
  rootNode.data('side', 0);

  // Recursive height calculation
  function calcSubtreeHeight(node) {
    const children = node.outgoers('node');
    if (!children.length) return baseNodeHeight + verticalPadding;
    return children.reduce((sum, child) => sum + calcSubtreeHeight(child), 0);
  }

  // Recursive positioning with dynamic spacing
  function positionChildren(node, startY) {
    const children = node.outgoers('node');
    if (!children.length) return;

    const side = node.data('side') || (node.position().x < centerX ? -1 : 1);
    let currentY = startY;

    children.forEach(child => {
      const subtreeHeight = calcSubtreeHeight(child);

      // Dynamic node size
      const labelLength = child.data('label')?.length || 0;
      const maxWidth = 300; // or 350

const nodeWidth = Math.min(Math.max(baseNodeWidth, labelLength * 8), maxWidth);

      const nodeHeight = baseNodeHeight;

      // Dynamic horizontal spacing based on parent and number of children
      const numChildren = children.length;
      let spacing = baseHorizontalSpacing + Math.max(labelLength * 3, numChildren * 20);

      const x = node.position().x + side * spacing;
      const y = currentY + subtreeHeight / 2 - nodeHeight / 2;

      child.position({ x, y });
      child.data('side', side);

      positionChildren(child, currentY);
      currentY += subtreeHeight;

      // Apply dynamic style
      child.style({
        width: nodeWidth,
        height: nodeHeight,
        'text-wrap': 'wrap',
        'text-max-width': nodeWidth - 20,
        'font-size': 16
      });
    });
  }

  // Level 1 nodes splitting left/right
  const level1Nodes = cy.nodes().filter(n => n.data('level') === 1);
  const nodesWithWeight = level1Nodes.map(n => ({ node: n, weight: calcSubtreeHeight(n) }));
  nodesWithWeight.sort((a, b) => b.weight - a.weight);

  let leftNodes = [], rightNodes = [], leftWeight = 0, rightWeight = 0;

  nodesWithWeight.forEach(({ node, weight }) => {
    if (leftWeight <= rightWeight) {
      node.data('side', -1);
      leftWeight += weight;
      leftNodes.push({ node, weight });
    } else {
      node.data('side', 1);
      rightWeight += weight;
      rightNodes.push({ node, weight });
    }
  });

  function layoutSide(nodesArray, side) {
    const totalHeight = nodesArray.reduce((sum, n) => sum + n.weight, 0);
    let currentY = centerY - totalHeight / 2;

    nodesArray.forEach(({ node, weight }) => {
      const x = centerX + side * baseHorizontalSpacing;
      const y = currentY + weight / 2 - baseNodeHeight / 2;

      node.position({ x, y });
      positionChildren(node, currentY);
      currentY += weight;
    });
  }

  layoutSide(leftNodes, -1);
  layoutSide(rightNodes, 1);

  cy.center();
  cy.fit(cy.elements(), 50);
}


document.getElementById('zoomInBtn').addEventListener('click', function () {
  cy.zoom({
    level: cy.zoom() * 1.2,
    renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 }
  });
});

document.getElementById('zoomOutBtn').addEventListener('click', function () {
  cy.zoom({
    level: cy.zoom() * 0.8,
    renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 }
  });
});

document.getElementById('resetZoomBtn').addEventListener('click', function () {
  cy.fit(cy.elements(), 50);
});

document.addEventListener("DOMContentLoaded", () => {
    const storedData = sessionStorage.getItem("mindmapCytoscape");
    console.log("Raw sessionStorage data:", storedData); // log raw string
    const StoreTree = sessionStorage.getItem("mindmapTree");

    if (!storedData) {
        alert("No mind map data found. Please generate a mind map first.");
         window.history.back();
        return;
    }

    let mindmapData;
    try {
        mindmapData = JSON.parse(storedData);
    } catch (err) {
        console.error("Failed to parse mindmapCytoscape:", err);
        return;
    }
    renderCytoscape(mindmapData);
    mapGenerated = true;
});
document.getElementById("uploadAgainBtn").addEventListener("click", () => {
    window.history.back();
});

function applyEdgeColorsByNodeLevel(cy) {
  if (!cy) return;

  cy.edges().forEach(edge => {
    const sourceNode = edge.source();
    const level = sourceNode.data('level') ?? 0;

    // Generate HSL color similar to your colored theme
    const hue = (level * 50) % 360;
    const edgeColor = `hsl(${hue}, 70%, 70%)`; // slightly lighter for edges

    edge.style({
      'line-color': edgeColor,
      'target-arrow-color': edgeColor
    });
  });
}
function filterElementsForInitialView(elements) {
    const keep = new Set();

    // Always keep root + level 1 nodes
    elements.forEach(el => {
        if (el.data && (el.data.level === 0 || el.data.level === 1)) {
            keep.add(el.data.id);
        }
    });

    // For each level 1, keep only the first child at level 2
    const seenParents = new Set();
    elements.forEach(el => {
        if (el.data && el.data.level === 2) {
            const parentEdge = elements.find(e =>
                e.data && e.data.target === el.data.id
            );
            if (parentEdge && !seenParents.has(parentEdge.data.source)) {
                keep.add(el.data.id); // child

                // ensure edge has id
                const edgeId = parentEdge.data.id || `${parentEdge.data.source}->${parentEdge.data.target}`;
                keep.add(edgeId);

                seenParents.add(parentEdge.data.source);
            }
        }
    });

    // Keep all edges connecting kept nodes
    elements.forEach(el => {
        if (el.data && el.data.source && keep.has(el.data.source) && keep.has(el.data.target)) {
            const edgeId = el.data.id || `${el.data.source}->${el.data.target}`;
            keep.add(edgeId);
        }
    });

    // Return filtered set
    return elements.filter(el => {
        const id = el.data.id || (el.data.source && el.data.target ? `${el.data.source}->${el.data.target}` : null);
        return id && keep.has(id);
    });
}

function populateHiddenChildren(elements) {
    const hidden = {};

    // Group edges by parent
    const childEdges = elements.filter(el => el.data && el.data.source && el.data.target);

    elements.forEach(el => {
        if (!el.data || typeof el.data.level !== 'number') return;

        const id = el.data.id;

        // Only for level-1 nodes
        if (el.data.level === 1) {
            // find all level-2 children for this node
            const children = childEdges
                .filter(e => e.data.source === id)
                .map(e => e.data.target);

            // Only keep those NOT already visible in initialElements
            if (children.length > 0) hidden[id] = children;
        }
    });

    return hidden;
}


//function attachRevealButtons(cy, elements) {
//    cy.nodes('.level-1').forEach(node => {
//        const id = node.id();
//        const children = hiddenChildren[id];
//
//        // Only show button if there are hidden children
//        if (!children || children.length === 0) return;
//
//        // Create button element
//        const btn = document.createElement('div');
//        btn.className = 'reveal-node-btn';
//        btn.textContent = '💡';  // Label + emoji
//
//        // Basic styling
//        btn.style.position = 'absolute';
//        btn.style.padding = '4px 10px';
//        btn.style.border = '1px solid #00bfff';
//        btn.style.borderRadius = '6px';
//        btn.style.backgroundColor = '#e0f7ff';
//        btn.style.fontWeight = 'bold';
//        btn.style.cursor = 'pointer';
//        btn.style.zIndex = 1000;
//        btn.style.boxShadow = '1px 1px 3px rgba(0,0,0,0.2)';
//        btn.style.userSelect = 'none';
//        btn.title = 'Learn more';
//
//        // Append inside Cytoscape container wrapper
//        const cyContainer = document.getElementById('cy-wrapper') || document.body;
//        cyContainer.appendChild(btn);
//
//        // Function to position button between level-1 and first hidden level-2 node
//        function updateBtnPosition() {
//            const nodePos = node.renderedPosition();
//
//            // Average position between node and first hidden child
//            const firstChildId = children[0];
//            const childNode = cy.getElementById(firstChildId);
//            let childPos = nodePos;
//            if (childNode && childNode.renderedPosition) {
//                childPos = childNode.renderedPosition();
//            }
//
//            btn.style.left = `${(nodePos.x + childPos.x) / 2}px`;
//            btn.style.top = `${(nodePos.y + childPos.y) / 2}px`;
//        }
//
//        updateBtnPosition();
//
//        // Update button whenever nodes move, graph pans, or zooms
//        cy.on('position pan zoom resize', () => updateBtnPosition());
//
//        // Click handler to reveal hidden children
//        btn.addEventListener('click', e => {
//            e.stopPropagation();
//             hiddenChildren[id].forEach(hid => {
//        // Only add node if it doesn't exist yet
//        if (!cy.getElementById(hid).length) {
//            const ele = elements.find(e => e.data && e.data.id === hid);
//            if (ele) cy.add(ele);
//
//            // Add the edge connecting parent (id) -> child (hid)
//            const edge = elements.find(el => el.data && el.data.source === id && el.data.target === hid);
//            if (edge && !cy.getElementById(edge.data.id).length) {
//                cy.add(edge);
//            }
//        }
//    });
//
//        if (currentLayout === 'dagre') {
//  applyCustomDagreLayout(cy);
//} else if (currentLayout === 'splitTree') {
//  // do nothing here — already applied
//}else {
// cy.layout({ name: currentLayout, animate: true }).run();
//}
//            delete hiddenChildren[id];
//            btn.remove(); // Remove button after reveal
//        });
//    });
//}
//function attachRevealButtons(cy, elements) {
//  cy.nodes('.level-1').forEach(node => {
//    const id = node.id();
//    const children = hiddenChildren[id];
//
//    // Only show button if there are hidden children
//    if (!children || children.length === 0) return;
//
//    // Create button element
//    const btn = document.createElement('div');
//    btn.className = 'reveal-node-btn';
//    btn.textContent = '💡';  // Label + emoji
//
//    // Basic styling
//    btn.style.position = 'absolute';
//    btn.style.padding = '4px 10px';
//    btn.style.border = '1px solid #00bfff';
//    btn.style.borderRadius = '6px';
//    btn.style.backgroundColor = '#e0f7ff';
//    btn.style.fontWeight = 'bold';
//    btn.style.cursor = 'pointer';
//    btn.style.zIndex = 1000;
//    btn.style.boxShadow = '1px 1px 3px rgba(0,0,0,0.2)';
//    btn.style.userSelect = 'none';
//    btn.title = 'Learn more';
//
//    // Append inside Cytoscape container wrapper
//    const cyContainer = document.getElementById('cy-wrapper') || document.body;
//    cyContainer.appendChild(btn);
//
//    // Function to position button between parent and its first hidden child
//    function updateBtnPosition() {
//      const nodePos = node.renderedPosition();
//
//      const firstChildId = children[0];
//      const childNode = cy.getElementById(firstChildId);
//      let childPos = nodePos;
//      if (childNode && childNode.renderedPosition) {
//        childPos = childNode.renderedPosition();
//      }
//
//      btn.style.left = `${(nodePos.x + childPos.x) / 2}px`;
//      btn.style.top = `${(nodePos.y + childPos.y) / 2}px`;
//    }
//
//    updateBtnPosition();
//
//    // Update button whenever nodes move, graph pans, or zooms
//    cy.on('position pan zoom resize', () => updateBtnPosition());
//
//    // Click handler to reveal hidden children
//    btn.addEventListener('click', e => {
//      e.stopPropagation();
//
//      const parentPos = node.position();
//      let newNodes = [];
//
//      // --- Batch add hidden children + edges ---
//      cy.batch(() => {
//        hiddenChildren[id].forEach(hid => {
//          if (!cy.getElementById(hid).length) {
//            const ele = elements.find(e => e.data && e.data.id === hid);
//            if (ele) {
//              // Spawn at parent’s position first
//              ele.position = { x: parentPos.x, y: parentPos.y };
//              cy.add(ele);
//              newNodes.push(hid);
//            }
//
//            const edge = elements.find(el => el.data && el.data.source === id && el.data.target === hid);
//            if (edge && !cy.getElementById(edge.data.id).length) {
//              cy.add(edge);
//            }
//          }
//        });
//      });
//
//      // --- Run layout silently to calculate final positions ---
//      const layout = cy.layout({
//        name: currentLayout,
//        animate: false,
//        fit: false
//      });
//      layout.run();
//
//      // --- Animate new children + shift siblings ---
//      cy.nodes().forEach(n => {
//        const finalPos = n.position();
//
//        if (newNodes.includes(n.id())) {
//          // New child: start at parent, animate outward
//          n.position(parentPos);
//          n.animate({
//            position: finalPos
//          }, {
//            duration: 600,
//            easing: 'ease-out'
//          });
//        } else if (n.data('parent') === node.id()) {
//          // Existing sibling: smoothly shift
//          n.animate({
//            position: finalPos
//          }, {
//            duration: 600,
//            easing: 'ease-in-out'
//          });
//        }
//        // Others remain still
//      });
//
//      delete hiddenChildren[id];
//      btn.remove();
//    });
//  });
//}
