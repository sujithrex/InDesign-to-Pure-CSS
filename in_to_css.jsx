// InDesign Script: Export Text Frames & Shapes to Puppeteer HTML
// This script extracts text frames, rectangles, ovals, and lines

// Check if a document is open
if (app.documents.length === 0) {
    alert("Please open a document first.");
} else {
    var doc = app.activeDocument;
    
    // Save current ruler units and ruler origin
    var oldHorizontalUnits = doc.viewPreferences.horizontalMeasurementUnits;
    var oldVerticalUnits = doc.viewPreferences.verticalMeasurementUnits;
    var oldRulerOrigin = doc.viewPreferences.rulerOrigin;

    // Set units to millimeters and ruler origin to page origin
    doc.viewPreferences.horizontalMeasurementUnits = MeasurementUnits.MILLIMETERS;
    doc.viewPreferences.verticalMeasurementUnits = MeasurementUnits.MILLIMETERS;
    doc.viewPreferences.rulerOrigin = RulerOrigin.PAGE_ORIGIN;

    // Get page dimensions
    var widthInMM = doc.documentPreferences.pageWidth.toFixed(2);
    var heightInMM = doc.documentPreferences.pageHeight.toFixed(2);

    var page = doc.pages[0];

    // Get page bounds to calculate offset
    var pageBounds = page.bounds; // [y1, x1, y2, x2]
    var pageTop = pageBounds[0];
    var pageLeft = pageBounds[1];

    // Conversion factor: strokeWeight is ALWAYS in points, regardless of measurement units
    // 1 point = 0.352778 mm
    var pointsToMM = 0.352778;

    // Function to convert RGB color to hex
    function rgbToHex(colorObj) {
        try {
            if (colorObj.constructor.name === "Array") {
                var r = Math.round(colorObj[0]);
                var g = Math.round(colorObj[1]);
                var b = Math.round(colorObj[2]);
                return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
            }
            return "#000000";
        } catch(e) {
            return "#000000";
        }
    }
    
    // Function to get font name
    function getFontName(fontObj) {
        try {
            var fontName = fontObj.toString();
            if (fontName.toLowerCase().indexOf("vijaya") !== -1) {
                return "Vijaya";
            } else if (fontName.toLowerCase().indexOf("times") !== -1) {
                return "Times New Roman";
            }
            return "Vijaya";
        } catch(e) {
            return "Vijaya";
        }
    }
    
    // Function to get alignment
    function getAlignment(align) {
        switch(align) {
            case Justification.LEFT_ALIGN:
                return { textAlign: "left", justifyContent: "flex-start" };
            case Justification.CENTER_ALIGN:
                return { textAlign: "center", justifyContent: "center" };
            case Justification.RIGHT_ALIGN:
                return { textAlign: "right", justifyContent: "flex-end" };
            case Justification.LEFT_JUSTIFIED:
            case Justification.RIGHT_JUSTIFIED:
            case Justification.CENTER_JUSTIFIED:
            case Justification.FULLY_JUSTIFIED:
                return { textAlign: "justify", justifyContent: "flex-start" };
            default:
                return { textAlign: "left", justifyContent: "flex-start" };
        }
    }
    
    // Function to get vertical alignment
    function getVerticalAlignment(vAlign) {
        switch(vAlign) {
            case VerticalJustification.TOP_ALIGN:
                return "flex-start";
            case VerticalJustification.CENTER_ALIGN:
                return "center";
            case VerticalJustification.BOTTOM_ALIGN:
                return "flex-end";
            default:
                return "flex-start";
        }
    }
    
    // Collect all elements (text frames and shapes)
    var elements = [];
    
    // Extract Text Frames
    var textFrames = page.textFrames;
    for (var i = 0; i < textFrames.length; i++) {
        var frame = textFrames[i];

        // Skip text frames that contain tables - they will be extracted separately
        if (frame.tables.length > 0) {
            continue;
        }

        // For text frames, use geometricBounds (excludes stroke)
        var bounds = frame.geometricBounds; // [y1, x1, y2, x2]

        // Get rotation angle
        var rotation = 0;
        try {
            rotation = frame.rotationAngle;
        } catch(e) {}

        // Get bounding box dimensions and position
        var bbWidth = bounds[3] - bounds[1];
        var bbHeight = bounds[2] - bounds[0];
        var bbX = bounds[1] - pageLeft;
        var bbY = bounds[0] - pageTop;

        var x, y, width, height, centerX, centerY;

        if (Math.abs(rotation) < 0.01) {
            // No rotation - use geometricBounds directly
            x = bbX.toFixed(2);
            y = bbY.toFixed(2);
            width = bbWidth.toFixed(2);
            height = bbHeight.toFixed(2);
            centerX = null;
            centerY = null;
        } else {
            // Rotated frame
            // geometricBounds gives bounding box (axis-aligned rectangle)
            // For 90°/270° rotations, bounding box dimensions are swapped
            if (Math.abs(Math.abs(rotation) - 90) < 5 || Math.abs(Math.abs(rotation) - 270) < 5) {
                width = bbHeight;  // Swap to get actual frame dimensions
                height = bbWidth;
            } else {
                width = bbWidth;
                height = bbHeight;
            }

            // The center of the bounding box is the rotation center (stays fixed in InDesign)
            // We'll position by center and use transform-origin: center
            centerX = (bbX + bbWidth / 2).toFixed(2);
            centerY = (bbY + bbHeight / 2).toFixed(2);
            x = null;  // Will use centerX/centerY instead
            y = null;
            width = width.toFixed(2);
            height = height.toFixed(2);
        }
        var textContent = frame.contents;
        
        // Get text frame insets
        var insetTop = 0, insetBottom = 0, insetLeft = 0, insetRight = 0;
        try {
            insetTop = frame.textFramePreferences.insetSpacing[0].toFixed(2);
            insetLeft = frame.textFramePreferences.insetSpacing[1].toFixed(2);
            insetBottom = frame.textFramePreferences.insetSpacing[2].toFixed(2);
            insetRight = frame.textFramePreferences.insetSpacing[3].toFixed(2);
        } catch(e) {}
        
        // Get text properties
        var fontSize = 12;
        var fontFamily = "Vijaya";
        var fontColor = "#000000";
        var alignment = { textAlign: "left", justifyContent: "flex-start" };
        var lineHeight = "normal";
        
        try {
            if (frame.paragraphs.length > 0) {
                var para = frame.paragraphs[0];
                if (para.characters.length > 0) {
                    var charObj = para.characters[0];
                    fontSize = charObj.pointSize.toFixed(1);
                    fontFamily = getFontName(charObj.appliedFont);
                    fontColor = rgbToHex(charObj.fillColor.colorValue);
                    
                    try {
                        var leading = charObj.leading;
                        if (leading !== Leading.AUTO) {
                            lineHeight = (leading / fontSize).toFixed(2);
                        }
                    } catch(e) {}
                }
                alignment = getAlignment(para.justification);
            }
        } catch(e) {}
        
        var verticalAlign = "flex-start";
        try {
            verticalAlign = getVerticalAlignment(frame.textFramePreferences.verticalJustification);
        } catch(e) {}

        // Format rotation for output
        rotation = rotation.toFixed(1);

        var borderWidth = 0;
        var borderColor = "#000000";
        try {
            if (frame.strokeWeight > 0) {
                // Convert strokeWeight from points to millimeters
                borderWidth = frame.strokeWeight * pointsToMM;
                borderColor = rgbToHex(frame.strokeColor.colorValue);
            }
        } catch(e) {}

        var backgroundColor = "transparent";
        try {
            if (frame.fillColor.constructor.name !== "String") {
                backgroundColor = rgbToHex(frame.fillColor.colorValue);
            }
        } catch(e) {}

        elements.push({
            type: "text",
            text: textContent,
            x: x,
            y: y,
            centerX: centerX,
            centerY: centerY,
            width: width,
            height: height,
            fontSize: fontSize,
            fontFamily: fontFamily,
            fontColor: fontColor,
            textAlign: alignment.textAlign,
            justifyContent: alignment.justifyContent,
            verticalAlign: verticalAlign,
            rotation: rotation,
            borderWidth: borderWidth.toFixed(2),
            borderColor: borderColor,
            backgroundColor: backgroundColor,
            insetTop: insetTop,
            insetBottom: insetBottom,
            insetLeft: insetLeft,
            insetRight: insetRight,
            lineHeight: lineHeight
        });
    }
    
    // Extract Rectangles (including rounded rectangles)
    var rectangles = page.rectangles;
    for (var i = 0; i < rectangles.length; i++) {
        var rect = rectangles[i];

        // Use visibleBounds which INCLUDES the stroke
        // geometricBounds EXCLUDES the stroke
        var bounds = rect.visibleBounds;

        // Adjust coordinates to be page-relative
        var x = (bounds[1] - pageLeft).toFixed(2);
        var y = (bounds[0] - pageTop).toFixed(2);
        var width = (bounds[3] - bounds[1]).toFixed(2);
        var height = (bounds[2] - bounds[0]).toFixed(2);
        
        var borderWidth = 0;
        var borderColor = "#000000";
        try {
            if (rect.strokeWeight > 0) {
                // Convert strokeWeight from points to millimeters
                borderWidth = rect.strokeWeight * pointsToMM;
                borderColor = rgbToHex(rect.strokeColor.colorValue);
            }
        } catch(e) {}

        // Since we're using visibleBounds (which includes stroke),
        // and CSS border-box makes borders go inside,
        // we don't need to adjust dimensions - visibleBounds already gives us the full size

        var backgroundColor = "transparent";
        try {
            if (rect.fillColor.constructor.name !== "String") {
                backgroundColor = rgbToHex(rect.fillColor.colorValue);
            }
        } catch(e) {}

        var rotation = 0;
        try {
            rotation = rect.rotationAngle.toFixed(1);
        } catch(e) {}

        // For rotated rectangles (90° or 270°), swap width and height
        var finalWidth = width;
        var finalHeight = height;
        var rotationAngle = parseFloat(rotation);

        if ((Math.abs(rotationAngle - 90) < 5) || (Math.abs(rotationAngle - 270) < 5) ||
            (Math.abs(rotationAngle + 90) < 5) || (Math.abs(rotationAngle + 270) < 5)) {
            finalWidth = height;
            finalHeight = width;
        }

        // Get corner radius for rounded rectangles
        var borderRadius = 0;
        try {
            var corners = rect.cornerOptions;
            if (corners && corners.topLeftCornerRadius) {
                borderRadius = corners.topLeftCornerRadius.toFixed(2);
            }
        } catch(e) {}

        elements.push({
            type: "rectangle",
            x: x,
            y: y,
            width: finalWidth,
            height: finalHeight,
            borderWidth: borderWidth.toFixed(2),
            borderColor: borderColor,
            backgroundColor: backgroundColor,
            rotation: rotation,
            borderRadius: borderRadius
        });
    }
    
    // Extract Ovals (circles/ellipses)
    var ovals = page.ovals;
    for (var i = 0; i < ovals.length; i++) {
        var oval = ovals[i];

        // Use visibleBounds which INCLUDES the stroke
        var bounds = oval.visibleBounds;

        // Adjust coordinates to be page-relative
        var x = (bounds[1] - pageLeft).toFixed(2);
        var y = (bounds[0] - pageTop).toFixed(2);
        var width = (bounds[3] - bounds[1]).toFixed(2);
        var height = (bounds[2] - bounds[0]).toFixed(2);
        
        var borderWidth = 0;
        var borderColor = "#000000";
        try {
            if (oval.strokeWeight > 0) {
                // Convert strokeWeight from points to millimeters
                borderWidth = oval.strokeWeight * pointsToMM;
                borderColor = rgbToHex(oval.strokeColor.colorValue);
            }
        } catch(e) {}

        // Since we're using visibleBounds (which includes stroke),
        // we don't need to adjust dimensions

        var backgroundColor = "transparent";
        try {
            if (oval.fillColor.constructor.name !== "String") {
                backgroundColor = rgbToHex(oval.fillColor.colorValue);
            }
        } catch(e) {}

        var rotation = 0;
        try {
            rotation = oval.rotationAngle.toFixed(1);
        } catch(e) {}

        // For rotated ovals (90° or 270°), swap width and height
        var finalWidth = width;
        var finalHeight = height;
        var rotationAngle = parseFloat(rotation);

        if ((Math.abs(rotationAngle - 90) < 5) || (Math.abs(rotationAngle - 270) < 5) ||
            (Math.abs(rotationAngle + 90) < 5) || (Math.abs(rotationAngle + 270) < 5)) {
            finalWidth = height;
            finalHeight = width;
        }

        elements.push({
            type: "oval",
            x: x,
            y: y,
            width: finalWidth,
            height: finalHeight,
            borderWidth: borderWidth.toFixed(2),
            borderColor: borderColor,
            backgroundColor: backgroundColor,
            rotation: rotation
        });
    }
    
    // Extract Tables
    var tables = page.textFrames;
    for (var i = 0; i < tables.length; i++) {
        var textFrame = tables[i];
        if (textFrame.tables.length > 0) {
            for (var t = 0; t < textFrame.tables.length; t++) {
                var table = textFrame.tables[t];

                // Get table bounds
                var tableBounds = textFrame.geometricBounds;
                var tableX = (tableBounds[1] - pageLeft);
                var tableY = (tableBounds[0] - pageTop);

                // Extract each cell as a rectangle with borders
                for (var r = 0; r < table.rows.length; r++) {
                    for (var c = 0; c < table.columns.length; c++) {
                        try {
                            var cell = table.cells.item(r * table.columns.length + c);

                            // Get cell text content
                            var cellText = "";
                            try {
                                cellText = cell.texts[0].contents;
                            } catch(e) {}

                            // Get cell bounds relative to text frame
                            // Note: Cell bounds are relative to the parent text frame
                            var cellBounds = cell.geometricBounds;

                            var cellX = (cellBounds[1] - pageLeft);
                            var cellY = (cellBounds[0] - pageTop);
                            var cellWidth = (cellBounds[3] - cellBounds[1]);
                            var cellHeight = (cellBounds[2] - cellBounds[0]);

                            // Get cell borders (top, left, bottom, right)
                            var topBorder = 0, leftBorder = 0, bottomBorder = 0, rightBorder = 0;
                            var borderColor = "#000000";

                            try {
                                if (cell.topEdgeStrokeWeight > 0) {
                                    // Convert from points to millimeters
                                    topBorder = cell.topEdgeStrokeWeight * pointsToMM;
                                    try {
                                        borderColor = rgbToHex(cell.topEdgeStrokeColor.colorValue);
                                    } catch(e) {}
                                }
                            } catch(e) {}

                            try {
                                if (cell.leftEdgeStrokeWeight > 0) {
                                    // Convert from points to millimeters
                                    leftBorder = cell.leftEdgeStrokeWeight * pointsToMM;
                                }
                            } catch(e) {}

                            try {
                                if (cell.bottomEdgeStrokeWeight > 0) {
                                    // Convert from points to millimeters
                                    bottomBorder = cell.bottomEdgeStrokeWeight * pointsToMM;
                                }
                            } catch(e) {}

                            try {
                                if (cell.rightEdgeStrokeWeight > 0) {
                                    // Convert from points to millimeters
                                    rightBorder = cell.rightEdgeStrokeWeight * pointsToMM;
                                }
                            } catch(e) {}

                            // Get cell background color
                            var cellBgColor = "transparent";
                            try {
                                if (cell.fillColor.constructor.name !== "String") {
                                    cellBgColor = rgbToHex(cell.fillColor.colorValue);
                                }
                            } catch(e) {}

                            // Get text properties
                            var cellFontSize = 12;
                            var cellFontFamily = "Vijaya";
                            var cellFontColor = "#000000";
                            var cellTextAlign = "left";

                            try {
                                if (cell.texts.length > 0 && cell.texts[0].characters.length > 0) {
                                    var charObj = cell.texts[0].characters[0];
                                    cellFontSize = charObj.pointSize.toFixed(1);
                                    cellFontFamily = getFontName(charObj.appliedFont);
                                    cellFontColor = rgbToHex(charObj.fillColor.colorValue);
                                }
                                if (cell.texts.length > 0 && cell.texts[0].paragraphs.length > 0) {
                                    var para = cell.texts[0].paragraphs[0];
                                    var align = getAlignment(para.justification);
                                    cellTextAlign = align.textAlign;
                                }
                            } catch(e) {}

                            elements.push({
                                type: "tablecell",
                                x: cellX.toFixed(2),
                                y: cellY.toFixed(2),
                                width: cellWidth.toFixed(2),
                                height: cellHeight.toFixed(2),
                                text: cellText,
                                topBorder: topBorder.toFixed(2),
                                leftBorder: leftBorder.toFixed(2),
                                bottomBorder: bottomBorder.toFixed(2),
                                rightBorder: rightBorder.toFixed(2),
                                borderColor: borderColor,
                                backgroundColor: cellBgColor,
                                fontSize: cellFontSize,
                                fontFamily: cellFontFamily,
                                fontColor: cellFontColor,
                                textAlign: cellTextAlign
                            });
                        } catch(e) {
                            // Skip cells that can't be accessed
                        }
                    }
                }
            }
        }
    }

    // Extract Images (placed in rectangles)
    var allRectangles = page.rectangles;
    for (var i = 0; i < allRectangles.length; i++) {
        var rect = allRectangles[i];

        // Check if rectangle contains an image
        if (rect.allGraphics.length > 0) {
            var graphic = rect.allGraphics[0];

            // Get image file path
            var imagePath = "";
            try {
                if (graphic.itemLink && graphic.itemLink.filePath) {
                    imagePath = graphic.itemLink.filePath;
                }
            } catch(e) {
                // No linked file
                continue;
            }

            if (imagePath === "") continue;

            // Use visibleBounds which includes stroke
            var bounds = rect.visibleBounds;

            var x = (bounds[1] - pageLeft).toFixed(2);
            var y = (bounds[0] - pageTop).toFixed(2);
            var width = (bounds[3] - bounds[1]).toFixed(2);
            var height = (bounds[2] - bounds[0]).toFixed(2);

            // Get rotation
            var rotation = 0;
            try {
                rotation = rect.rotationAngle.toFixed(1);
            } catch(e) {}

            // Get stroke/border
            var borderWidth = 0;
            var borderColor = "#000000";
            try {
                if (rect.strokeWeight > 0) {
                    borderWidth = rect.strokeWeight * pointsToMM;
                    borderColor = rgbToHex(rect.strokeColor.colorValue);
                }
            } catch(e) {}

            // For rotated images (90° or 270°), swap width and height
            var finalWidth = width;
            var finalHeight = height;
            var rotationAngle = parseFloat(rotation);

            if ((Math.abs(rotationAngle - 90) < 5) || (Math.abs(rotationAngle - 270) < 5) ||
                (Math.abs(rotationAngle + 90) < 5) || (Math.abs(rotationAngle + 270) < 5)) {
                finalWidth = height;
                finalHeight = width;
            }

            // Get corner radius
            var borderRadius = 0;
            try {
                if (rect.constructor.name === "Rectangle") {
                    var corners = rect.cornerRadius;
                    if (typeof corners === "number") {
                        borderRadius = corners.toFixed(2);
                    } else if (corners.length > 0) {
                        borderRadius = corners[0].toFixed(2);
                    }
                }
            } catch(e) {}

            elements.push({
                type: "image",
                x: x,
                y: y,
                width: finalWidth,
                height: finalHeight,
                imagePath: imagePath,
                rotation: rotation,
                borderWidth: borderWidth.toFixed(2),
                borderColor: borderColor,
                borderRadius: borderRadius
            });
        }
    }

    // Extract Lines
    var lines = page.graphicLines;
    for (var i = 0; i < lines.length; i++) {
        var line = lines[i];
        var paths = line.paths;

        if (paths.length > 0) {
            var path = paths[0];
            var points = path.pathPoints;

            if (points.length >= 2) {
                var startPoint = points[0].anchor;
                var endPoint = points[points.length - 1].anchor;

                // NOTE: PathPoint.anchor uses [x, y] format (different from geometricBounds!)
                // geometricBounds uses [y1, x1, y2, x2] but anchor uses [x, y]
                // Adjust coordinates to be page-relative
                var x1 = (startPoint[0] - pageLeft).toFixed(2);
                var y1 = (startPoint[1] - pageTop).toFixed(2);
                var x2 = (endPoint[0] - pageLeft).toFixed(2);
                var y2 = (endPoint[1] - pageTop).toFixed(2);
                
                var lineWidth = 1;
                var lineColor = "#000000";
                try {
                    if (line.strokeWeight > 0) {
                        // Convert strokeWeight from points to millimeters
                        lineWidth = (line.strokeWeight * pointsToMM).toFixed(2);
                        lineColor = rgbToHex(line.strokeColor.colorValue);
                    }
                } catch(e) {}
                
                elements.push({
                    type: "line",
                    x1: x1, y1: y1, x2: x2, y2: y2,
                    lineWidth: lineWidth,
                    lineColor: lineColor
                });
            }
        }
    }
    
    // Restore original units and ruler origin
    doc.viewPreferences.horizontalMeasurementUnits = oldHorizontalUnits;
    doc.viewPreferences.verticalMeasurementUnits = oldVerticalUnits;
    doc.viewPreferences.rulerOrigin = oldRulerOrigin;
    
    // Generate HTML
    var htmlStyles = '        @font-face {\n';
    htmlStyles += '          font-family: \'Vijaya\';\n';
    htmlStyles += '          src: url(\'./Vijaya.ttf\') format(\'truetype\');\n';
    htmlStyles += '        }\n';
    htmlStyles += '        * {\n';
    htmlStyles += '          margin: 0;\n';
    htmlStyles += '          padding: 0;\n';
    htmlStyles += '          box-sizing: border-box;\n';
    htmlStyles += '        }\n';
    htmlStyles += '        body {\n';
    htmlStyles += '          width: ' + widthInMM + 'mm;\n';
    htmlStyles += '          height: ' + heightInMM + 'mm;\n';
    htmlStyles += '          position: relative;\n';
    htmlStyles += '          overflow: hidden;\n';
    htmlStyles += '        }\n';
    htmlStyles += '        .text-frame {\n';
    htmlStyles += '          position: absolute;\n';
    htmlStyles += '          display: flex;\n';
    htmlStyles += '          flex-direction: column;\n';
    htmlStyles += '          overflow: hidden;\n';
    htmlStyles += '        }\n';
    htmlStyles += '        .text-content {\n';
    htmlStyles += '          width: 100%;\n';
    htmlStyles += '          word-wrap: break-word;\n';
    htmlStyles += '          overflow-wrap: break-word;\n';
    htmlStyles += '        }\n';
    htmlStyles += '        .shape {\n';
    htmlStyles += '          position: absolute;\n';
    htmlStyles += '        }\n';
    htmlStyles += '        .line {\n';
    htmlStyles += '          position: absolute;\n';
    htmlStyles += '        }\n';
    htmlStyles += '        .table-cell {\n';
    htmlStyles += '          position: absolute;\n';
    htmlStyles += '          overflow: hidden;\n';
    htmlStyles += '        }\n';
    htmlStyles += '        .image-frame {\n';
    htmlStyles += '          position: absolute;\n';
    htmlStyles += '        }\n';
    
    var htmlBody = '';
    
    // Generate HTML for all elements
    for (var j = 0; j < elements.length; j++) {
        var elem = elements[j];
        
        if (elem.type === "text") {
            var escapeText = elem.text.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$/g, '\\$');

            htmlBody += '      <div class="text-frame" style="\n';

            // For rotated frames, position by center; for non-rotated, position by top-left
            if (elem.centerX !== null && elem.centerY !== null) {
                // Rotated frame - position by center
                htmlBody += '        left: ' + elem.centerX + 'mm;\n';
                htmlBody += '        top: ' + elem.centerY + 'mm;\n';
                htmlBody += '        margin-left: -' + (parseFloat(elem.width) / 2).toFixed(2) + 'mm;\n';
                htmlBody += '        margin-top: -' + (parseFloat(elem.height) / 2).toFixed(2) + 'mm;\n';
            } else {
                // Non-rotated frame - position by top-left
                htmlBody += '        left: ' + elem.x + 'mm;\n';
                htmlBody += '        top: ' + elem.y + 'mm;\n';
            }

            htmlBody += '        width: ' + elem.width + 'mm;\n';
            htmlBody += '        height: ' + elem.height + 'mm;\n';

            if (parseFloat(elem.rotation) !== 0) {
                // InDesign: positive = counter-clockwise, CSS: positive = clockwise
                // So we need to negate the angle
                var cssRotation = -parseFloat(elem.rotation);
                htmlBody += '        transform: rotate(' + cssRotation.toFixed(1) + 'deg);\n';
                htmlBody += '        transform-origin: center center;\n';
            }

            if (parseFloat(elem.borderWidth) > 0) {
                htmlBody += '        border: ' + elem.borderWidth + 'mm solid ' + elem.borderColor + ';\n';
            }

            if (elem.backgroundColor !== "transparent") {
                htmlBody += '        background-color: ' + elem.backgroundColor + ';\n';
            }

            htmlBody += '      ">\n';
            htmlBody += '        <div class="text-content" style="\n';
            htmlBody += '          width: 100%;\n';
            htmlBody += '          height: 100%;\n';
            htmlBody += '          box-sizing: border-box;\n';
            htmlBody += '          padding: ' + elem.insetTop + 'mm ' + elem.insetRight + 'mm ' + elem.insetBottom + 'mm ' + elem.insetLeft + 'mm;\n';
            htmlBody += '          display: flex;\n';
            htmlBody += '          flex-direction: column;\n';
            htmlBody += '          justify-content: ' + elem.verticalAlign + ';\n';
            htmlBody += '          align-items: ' + elem.justifyContent + ';\n';
            htmlBody += '          font-size: ' + elem.fontSize + 'pt;\n';
            htmlBody += '          font-family: \'' + elem.fontFamily + '\';\n';
            htmlBody += '          color: ' + elem.fontColor + ';\n';
            htmlBody += '          text-align: ' + elem.textAlign + ';\n';

            if (elem.lineHeight !== "normal") {
                htmlBody += '          line-height: ' + elem.lineHeight + ';\n';
            }

            htmlBody += '        ">' + escapeText + '</div>\n';
            htmlBody += '      </div>\n';
        }
        else if (elem.type === "rectangle") {
            htmlBody += '      <div class="shape" style="\n';
            htmlBody += '        left: ' + elem.x + 'mm;\n';
            htmlBody += '        top: ' + elem.y + 'mm;\n';
            htmlBody += '        width: ' + elem.width + 'mm;\n';
            htmlBody += '        height: ' + elem.height + 'mm;\n';
            
            if (parseFloat(elem.borderRadius) > 0) {
                htmlBody += '        border-radius: ' + elem.borderRadius + 'mm;\n';
            }
            
            if (parseFloat(elem.borderWidth) > 0) {
                htmlBody += '        border: ' + elem.borderWidth + 'mm solid ' + elem.borderColor + ';\n';
            }
            
            if (elem.backgroundColor !== "transparent") {
                htmlBody += '        background-color: ' + elem.backgroundColor + ';\n';
            }
            
            if (parseFloat(elem.rotation) !== 0) {
                var cssRotation = -parseFloat(elem.rotation);
                htmlBody += '        transform: rotate(' + cssRotation.toFixed(1) + 'deg);\n';
                htmlBody += '        transform-origin: top left;\n';
            }

            htmlBody += '      "></div>\n';
        }
        else if (elem.type === "tablecell") {
            var escapeText = elem.text.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$/g, '\\$');

            htmlBody += '      <div class="table-cell" style="\n';
            htmlBody += '        left: ' + elem.x + 'mm;\n';
            htmlBody += '        top: ' + elem.y + 'mm;\n';
            htmlBody += '        width: ' + elem.width + 'mm;\n';
            htmlBody += '        height: ' + elem.height + 'mm;\n';
            htmlBody += '        box-sizing: content-box;\n';

            // Add individual borders
            if (parseFloat(elem.topBorder) > 0) {
                htmlBody += '        border-top: ' + elem.topBorder + 'mm solid ' + elem.borderColor + ';\n';
            }
            if (parseFloat(elem.leftBorder) > 0) {
                htmlBody += '        border-left: ' + elem.leftBorder + 'mm solid ' + elem.borderColor + ';\n';
            }
            if (parseFloat(elem.bottomBorder) > 0) {
                htmlBody += '        border-bottom: ' + elem.bottomBorder + 'mm solid ' + elem.borderColor + ';\n';
            }
            if (parseFloat(elem.rightBorder) > 0) {
                htmlBody += '        border-right: ' + elem.rightBorder + 'mm solid ' + elem.borderColor + ';\n';
            }

            if (elem.backgroundColor !== "transparent") {
                htmlBody += '        background-color: ' + elem.backgroundColor + ';\n';
            }

            htmlBody += '        display: flex;\n';
            htmlBody += '        align-items: center;\n';
            htmlBody += '        padding: 1mm;\n';
            htmlBody += '      ">\n';
            htmlBody += '        <div style="\n';
            htmlBody += '          font-size: ' + elem.fontSize + 'pt;\n';
            htmlBody += '          font-family: \'' + elem.fontFamily + '\';\n';
            htmlBody += '          color: ' + elem.fontColor + ';\n';
            htmlBody += '          text-align: ' + elem.textAlign + ';\n';
            htmlBody += '          width: 100%;\n';
            htmlBody += '        ">' + escapeText + '</div>\n';
            htmlBody += '      </div>\n';
        }
        else if (elem.type === "oval") {
            htmlBody += '      <div class="shape" style="\n';
            htmlBody += '        left: ' + elem.x + 'mm;\n';
            htmlBody += '        top: ' + elem.y + 'mm;\n';
            htmlBody += '        width: ' + elem.width + 'mm;\n';
            htmlBody += '        height: ' + elem.height + 'mm;\n';
            htmlBody += '        border-radius: 50%;\n';
            
            if (parseFloat(elem.borderWidth) > 0) {
                htmlBody += '        border: ' + elem.borderWidth + 'mm solid ' + elem.borderColor + ';\n';
            }
            
            if (elem.backgroundColor !== "transparent") {
                htmlBody += '        background-color: ' + elem.backgroundColor + ';\n';
            }
            
            if (parseFloat(elem.rotation) !== 0) {
                var cssRotation = -parseFloat(elem.rotation);
                htmlBody += '        transform: rotate(' + cssRotation.toFixed(1) + 'deg);\n';
                htmlBody += '        transform-origin: top left;\n';
            }

            htmlBody += '      "></div>\n';
        }
        else if (elem.type === "image") {
            htmlBody += '      <div class="image-frame" style="\n';
            htmlBody += '        left: ' + elem.x + 'mm;\n';
            htmlBody += '        top: ' + elem.y + 'mm;\n';
            htmlBody += '        width: ' + elem.width + 'mm;\n';
            htmlBody += '        height: ' + elem.height + 'mm;\n';

            if (parseFloat(elem.borderRadius) > 0) {
                htmlBody += '        border-radius: ' + elem.borderRadius + 'mm;\n';
            }

            if (parseFloat(elem.borderWidth) > 0) {
                htmlBody += '        border: ' + elem.borderWidth + 'mm solid ' + elem.borderColor + ';\n';
            }

            if (parseFloat(elem.rotation) !== 0) {
                var cssRotation = -parseFloat(elem.rotation);
                htmlBody += '        transform: rotate(' + cssRotation.toFixed(1) + 'deg);\n';
                htmlBody += '        transform-origin: top left;\n';
            }

            htmlBody += '        overflow: hidden;\n';
            htmlBody += '      ">\n';
            htmlBody += '        <img src="' + elem.imagePath.replace(/\\/g, '/') + '" style="width: 100%; height: 100%; object-fit: cover;" />\n';
            htmlBody += '      </div>\n';
        }
        else if (elem.type === "line") {
            var x1 = parseFloat(elem.x1);
            var y1 = parseFloat(elem.y1);
            var x2 = parseFloat(elem.x2);
            var y2 = parseFloat(elem.y2);

            // Calculate line length and angle
            var dx = x2 - x1;
            var dy = y2 - y1;
            var lineLength = Math.sqrt(dx * dx + dy * dy).toFixed(2);
            var angle = (Math.atan2(dy, dx) * 180 / Math.PI).toFixed(2);

            // Use SVG for more accurate line rendering
            htmlBody += '      <svg class="line" style="position: absolute; left: 0; top: 0; width: 100%; height: 100%; pointer-events: none;">\n';
            htmlBody += '        <line x1="' + elem.x1 + 'mm" y1="' + elem.y1 + 'mm" ';
            htmlBody += 'x2="' + elem.x2 + 'mm" y2="' + elem.y2 + 'mm" ';
            htmlBody += 'stroke="' + elem.lineColor + '" ';
            htmlBody += 'stroke-width="' + elem.lineWidth + 'mm" />\n';
            htmlBody += '      </svg>\n';
        }
    }
    
    // Create Puppeteer code
    var puppeteerCode = '// Install: npm install puppeteer\n\n';
    puppeteerCode += 'const puppeteer = require(\'puppeteer\');\n';
    puppeteerCode += 'const fs = require(\'fs\');\n\n';
    puppeteerCode += 'async function generateTamilPDF() {\n';
    puppeteerCode += '  const browser = await puppeteer.launch();\n';
    puppeteerCode += '  const page = await browser.newPage();\n\n';
    puppeteerCode += '  const html = `\n';
    puppeteerCode += '    <!DOCTYPE html>\n';
    puppeteerCode += '    <html>\n';
    puppeteerCode += '    <head>\n';
    puppeteerCode += '      <meta charset="UTF-8">\n';
    puppeteerCode += '      <style>\n';
    puppeteerCode += htmlStyles;
    puppeteerCode += '      </style>\n';
    puppeteerCode += '    </head>\n';
    puppeteerCode += '    <body>\n';
    puppeteerCode += htmlBody;
    puppeteerCode += '    </body>\n';
    puppeteerCode += '    </html>\n';
    puppeteerCode += '  `;\n\n';
    puppeteerCode += '  await page.setContent(html, { waitUntil: \'networkidle0\' });\n\n';
    puppeteerCode += '  await page.pdf({\n';
    puppeteerCode += '    path: \'tamil-output.pdf\',\n';
    puppeteerCode += '    width: \'' + widthInMM + 'mm\',\n';
    puppeteerCode += '    height: \'' + heightInMM + 'mm\',\n';
    puppeteerCode += '    printBackground: true,\n';
    puppeteerCode += '    preferCSSPageSize: true,\n';
    puppeteerCode += '    margin: { top: \'0mm\', right: \'0mm\', bottom: \'0mm\', left: \'0mm\' }\n';
    puppeteerCode += '  });\n\n';
    puppeteerCode += '  await browser.close();\n';
    puppeteerCode += '  console.log(\'PDF generated successfully!\');\n';
    puppeteerCode += '}\n\n';
    puppeteerCode += 'generateTamilPDF().catch(console.error);';
    
    // Count elements
    var textCount = 0;
    var rectCount = 0;
    var ovalCount = 0;
    var lineCount = 0;
    var tableCellCount = 0;
    var imageCount = 0;

    for (var k = 0; k < elements.length; k++) {
        if (elements[k].type === "text") textCount++;
        else if (elements[k].type === "rectangle") rectCount++;
        else if (elements[k].type === "oval") ovalCount++;
        else if (elements[k].type === "line") lineCount++;
        else if (elements[k].type === "tablecell") tableCellCount++;
        else if (elements[k].type === "image") imageCount++;
    }

    // Create dialog box
    var dialog = new Window("dialog", "Puppeteer Code with Text & Shapes");

    var infoText = "Page: " + widthInMM + "mm x " + heightInMM + "mm | ";
    infoText += "Text: " + textCount + " | Rectangles: " + rectCount + " | Circles: " + ovalCount + " | Lines: " + lineCount + " | Table Cells: " + tableCellCount + " | Images: " + imageCount;
    dialog.info = dialog.add("statictext", undefined, infoText);
    
    dialog.codeBox = dialog.add("edittext", undefined, puppeteerCode, {multiline: true, scrolling: true});
    dialog.codeBox.size = [700, 500];
    dialog.codeBox.active = true;
    
    var buttonGroup = dialog.add("group");
    buttonGroup.alignment = "center";
    
    var copyBtn = buttonGroup.add("button", undefined, "Select All");
    var closeBtn = buttonGroup.add("button", undefined, "Close", {name: "ok"});
    
    copyBtn.onClick = function() {
        dialog.codeBox.active = true;
        dialog.codeBox.textselection = [0, dialog.codeBox.text.length];
    };
    
    dialog.show();
}