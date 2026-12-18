Attribute VB_Name = "modStock"
Option Explicit

'==================================================================
'  LEE COOPER - STOCK TOOL  (modStock)  v6
'  Stock columns:  A=Article B=Color C=Size D=Carton E=Tier F=Use Date
'                  G=Order No (sirf website)  H=Channel (Website/Amazon/Other)
'  Used = Use Date (F) bhari hui.   Top tier = Tier (E) ka sabse bada number.
'
'  v6 me naya:
'   - Ek hi box: ASIN, Amazon SKU ya WEBSITE SKU (LC-1473-BLK-40) - sab chalta hai.
'   - Website SKU = website order: KSA order number zaroori (jaise KSA-100012-261218).
'     ASIN / Amazon SKU = Amazon, order number nahi chahiye (pehle jaisa).
'   - Menu par hi cartons ki list dikhti hai (popup nahi), status line ke saath.
'   - Har "Mark Used" ka record "Log" sheet me; galti ho to "UNDO LAST" button.
'   - Ek order do baar mark nahi hota (warning), carton me kam pair ho to poochta hai.
'   - "Website SKU" sheet: har Article/Color/Size ka website SKU.
'  Website har 10 min me ye sheet padhti hai. Jo website order G me nahi mila,
'  uska pair website par band rehta hai, isliye oversell nahi hoga.
'==================================================================

Private Const ASIN_SHEET As String = "ASIN"
Private Const STOCK_SHEET As String = "Stock"
Private Const MENU_SHEET As String = "Menu"
Private Const SKU_SHEET As String = "Website SKU"
Private Const LOG_SHEET As String = "Log"

Private Const C_ART As Long = 1
Private Const C_COL As Long = 2
Private Const C_SIZE As Long = 3
Private Const C_CARTON As Long = 4
Private Const C_TIER As Long = 5
Private Const C_USE As Long = 6
Private Const C_ORDER As Long = 7
Private Const C_CHANNEL As Long = 8
Private Const DATE_FMT As String = "dd-mmm-yyyy"

' Menu panel cells
Private Const P_CODE As String = "C5"
Private Const P_ART As String = "C6"
Private Const P_COL As String = "C7"
Private Const P_SIZE As String = "C8"
Private Const P_CARTON As String = "C9"
Private Const P_QTY As String = "C10"
Private Const P_DATE As String = "C11"
Private Const P_ORDER As String = "C12"
Private Const P_STATUS As String = "B14"
Private Const P_HINT As String = "D5"
Private Const R_TOP As String = "F5"          ' carton list starts here (F:H)
Private Const R_CLEAR As String = "F4:I40"

' ---- test hook (sirf testing ke liye; normal use me kuch nahi karta) ----
Public gTest As Boolean
Public gAnswers As Collection
Public gOut As String

'==================================================================
'  small helpers
'==================================================================
Private Function K(v As Variant) As String
    If IsError(v) Then K = "" Else K = UCase$(Trim$(CStr(v)))
End Function

' 40, "40", "40.0", " 40 " -> "40"
Private Function KS(v As Variant) As String
    Dim s As String: s = K(v)
    If s <> "" And IsNumeric(s) Then s = CStr(CDbl(s))
    KS = s
End Function

Private Function Blank(v As Variant) As Boolean
    If IsError(v) Then Blank = False: Exit Function
    Blank = IsEmpty(v) Or Trim$(CStr(v)) = ""
End Function

Private Function NumOr(v As Variant, ByVal dflt As Long) As Long
    If IsError(v) Then NumOr = dflt: Exit Function
    If IsNumeric(v) And Not Blank(v) Then NumOr = CLng(v) Else NumOr = dflt
End Function

Private Function SheetExists(ByVal nm As String) As Boolean
    Dim ws As Worksheet
    On Error Resume Next
    Set ws = ThisWorkbook.Sheets(nm)
    On Error GoTo 0
    SheetExists = Not ws Is Nothing
End Function

' last row with something in column A (UsedRange: works even if rows below were cleared)
Private Function LastRowOf(ws As Worksheet) As Long
    Dim r As Long
    r = ws.UsedRange.Row + ws.UsedRange.Rows.Count - 1
    Do While r > 1
        If Not Blank(ws.Cells(r, 1).Value) Then Exit Do
        r = r - 1
    Loop
    LastRowOf = r
End Function

' popups (test mode me answers queue se)
Private Sub Say(ByVal msg As String, Optional ByVal title As String = "Stock Tool", Optional ByVal bad As Boolean = False)
    If gTest Then
        gOut = gOut & "[" & title & "] " & msg & vbLf
    ElseIf bad Then
        MsgBox msg, vbExclamation, title
    Else
        MsgBox msg, vbInformation, title
    End If
End Sub

Private Function Ask(ByVal prompt As String, ByVal title As String, Optional ByVal dflt As String = "") As String
    If gTest Then
        If gAnswers Is Nothing Then Ask = "": Exit Function
        If gAnswers.Count = 0 Then Ask = "": Exit Function
        Ask = CStr(gAnswers.Item(1)): gAnswers.Remove 1
        gOut = gOut & "[ask " & title & "] -> " & Ask & vbLf
    Else
        Ask = InputBox(prompt, title, dflt)
    End If
End Function

Private Function Confirm(ByVal prompt As String, ByVal title As String) As Boolean
    If gTest Then
        Confirm = (UCase$(Ask(prompt, title)) = "Y")
    Else
        Confirm = (MsgBox(prompt, vbYesNo + vbQuestion, title) = vbYes)
    End If
End Function

' Menu status line (green = ok, red = problem)
Private Sub Status(ByVal msg As String, Optional ByVal bad As Boolean = False)
    If Not SheetExists(MENU_SHEET) Then Exit Sub
    With ThisWorkbook.Sheets(MENU_SHEET).Range(P_STATUS)
        .Value = Format$(Now, "hh:mm") & "  " & Replace(msg, vbCrLf, "  |  ")
        .Font.Bold = True
        If bad Then .Font.Color = RGB(176, 0, 32) Else .Font.Color = RGB(0, 110, 50)
    End With
End Sub

Private Sub Oops(ByVal where As String)
    Dim msg As String: msg = "Error " & Err.Number & ": " & Err.Description & "  (" & where & ")"
    On Error Resume Next
    Application.ScreenUpdating = True
    Application.EnableEvents = True
    Application.Cursor = xlDefault
    Status msg, True
    Say msg & vbCrLf & vbCrLf & "Kuch galat hua. Log sheet aur Stock sheet check karo, phir dobara try karo.", "Error", True
End Sub

Private Sub Fast(ByVal onOff As Boolean)
    If gTest Then Exit Sub
    On Error Resume Next
    Application.ScreenUpdating = Not onOff
    Application.EnableEvents = Not onOff
    Application.Cursor = IIf(onOff, xlWait, xlDefault)
End Sub

'==================================================================
'  codes: website SKU, ASIN, Amazon SKU, order numbers
'==================================================================
Private Function ColourCode(ByVal col As String) As String
    Select Case K(col)
        Case "BLACK": ColourCode = "BLK"
        Case "TAN": ColourCode = "TAN"
        Case "BROWN": ColourCode = "BRN"
        Case "JACOBIN": ColourCode = "JAC"
        Case Else: ColourCode = ""
    End Select
End Function

Private Function ColourName(ByVal code As String) As String
    Select Case K(code)
        Case "BLK": ColourName = "Black"
        Case "TAN": ColourName = "Tan"
        Case "BRN": ColourName = "Brown"
        Case "JAC": ColourName = "Jacobin"
        Case Else: ColourName = ""
    End Select
End Function

Public Function WebSku(ByVal art As String, ByVal col As String, ByVal sz As String) As String
    Dim c As String: c = ColourCode(col)
    If c = "" Or Trim$(art) = "" Or Trim$(sz) = "" Then WebSku = "" Else WebSku = "LC-" & Trim$(art) & "-" & c & "-" & KS(sz)
End Function

' code -> Article/Color/Size.  kind = "web" | "asin" | "amazon-sku"
Public Function LookupCode(ByVal code As String, ByRef art As String, ByRef col As String, _
                           ByRef sz As String, ByRef kind As String) As Boolean
    code = Replace(K(code), " ", "")
    kind = ""
    If code = "" Then Exit Function
    Dim p() As String, r As Long, v As Variant
    ' 1) website SKU: LC-1473-BLK-40
    If Left$(code, 3) = "LC-" Then
        p = Split(code, "-")
        If UBound(p) = 3 Then
            If ColourName(p(2)) <> "" And IsNumeric(p(1)) And IsNumeric(p(3)) Then
                art = p(1): col = ColourName(p(2)): sz = p(3): kind = "web"
                LookupCode = True: Exit Function
            End If
        End If
    End If
    ' 2) ASIN (col A) ya Amazon seller SKU (col B)
    If SheetExists(ASIN_SHEET) Then
        Dim wa As Worksheet: Set wa = ThisWorkbook.Sheets(ASIN_SHEET)
        Dim la As Long: la = LastRowOf(wa)
        If la >= 2 Then
            v = wa.Range("A1:E" & la).Value
            For r = 2 To la
                If K(v(r, 1)) = code Or K(v(r, 2)) = code Then
                    art = CStr(v(r, 3)): col = CStr(v(r, 4)): sz = KS(v(r, 5))
                    If K(v(r, 1)) = code Then kind = "asin" Else kind = "amazon-sku"
                    LookupCode = True: Exit Function
                End If
            Next r
        End If
    End If
    LookupCode = False
End Function

' order no -> "KSA-100012-261218" / "KSA-100012".  Galat ho to "".
' Chalta hai: "ksa-100012-261218", "KSA100012", "100012", "KSA 100012 261218"
Public Function NormOrder(ByVal s As String) As String
    s = UCase$(Trim$(s))
    s = Replace(Replace(s, " ", "-"), "/", "-")
    If Left$(s, 3) = "KSA" Then s = Mid$(s, 4)
    Do While Left$(s, 1) = "-": s = Mid$(s, 2): Loop
    Do While InStr(s, "--") > 0: s = Replace(s, "--", "-"): Loop
    Dim p() As String: p = Split(s, "-")
    NormOrder = ""
    If s = "" Then Exit Function
    If UBound(p) > 1 Then Exit Function
    If Not AllDigits(p(0)) Or Len(p(0)) < 6 Or Len(p(0)) > 7 Then Exit Function
    If UBound(p) = 1 Then
        If Not AllDigits(p(1)) Or Len(p(1)) <> 6 Then Exit Function
        NormOrder = "KSA-" & p(0) & "-" & p(1)
    Else
        NormOrder = "KSA-" & p(0)
    End If
End Function

Private Function AllDigits(ByVal s As String) As Boolean
    Dim i As Long
    If s = "" Then Exit Function
    For i = 1 To Len(s)
        If Mid$(s, i, 1) < "0" Or Mid$(s, i, 1) > "9" Then Exit Function
    Next i
    AllDigits = True
End Function

' "KSA-100012-261218" -> "100012" (duplicate check isi se)
Private Function OrderKey(ByVal s As String) As String
    Dim n As String: n = NormOrder(s)
    If n = "" Then OrderKey = "": Exit Function
    Dim p() As String: p = Split(n, "-")
    OrderKey = p(1)
End Function

Private Function AskOrder(ByVal what As String) As String
    Dim s As String
    Do
        s = Ask("WEBSITE order: " & what & vbCrLf & vbCrLf & _
                "Website dashboard se order number daalo" & vbCrLf & _
                "(jaise KSA-100012-261218, ya sirf 100012):", "Website Order No", "KSA-")
        If Trim$(s) = "" Or UCase$(Trim$(s)) = "KSA-" Then AskOrder = "": Exit Function
        AskOrder = NormOrder(s)
        If AskOrder <> "" Then Exit Function
        Say "Ye order number sahi nahi lag raha: " & s & vbCrLf & _
            "Format: KSA-100012-261218 (6-7 digit number, phir date).", "Galat Order No", True
    Loop
End Function

'==================================================================
'  stock reading
'==================================================================
Private Function StockOk(ByRef ws As Worksheet) As Boolean
    If Not SheetExists(STOCK_SHEET) Then Say "'" & STOCK_SHEET & "' sheet nahi mili.", "Error", True: Exit Function
    Set ws = ThisWorkbook.Sheets(STOCK_SHEET)
    If K(ws.Cells(1, C_ART).Value) <> "ARTICLE" Or K(ws.Cells(1, C_USE).Value) <> "USE DATE" Then
        Say "Stock sheet ke columns badal gaye hain. A = Article, F = Use Date hona chahiye.", "Error", True
        Exit Function
    End If
    If K(ws.Cells(1, C_ORDER).Value) = "" Then ws.Cells(1, C_ORDER).Value = "Order No"
    If K(ws.Cells(1, C_CHANNEL).Value) = "" Then ws.Cells(1, C_CHANNEL).Value = "Channel"
    StockOk = True
End Function

Private Function IsMatch(d As Variant, ByVal r As Long, ByVal art As String, ByVal col As String, ByVal sz As String) As Boolean
    IsMatch = (K(d(r, C_ART)) = K(art) And K(d(r, C_COL)) = K(col) And KS(d(r, C_SIZE)) = KS(sz))
End Function

' available pairs by carton: returns count; fills cart(), tier(), cnt() sorted top tier first
Private Function Cartons(d As Variant, ByVal n As Long, ByVal art As String, ByVal col As String, ByVal sz As String, _
                         ByRef cart() As String, ByRef tier() As Long, ByRef cnt() As Long, ByRef usedCnt As Long) As Long
    Dim m As Long, r As Long, i As Long, found As Boolean, cv As String, tv As Long
    ReDim cart(1 To n + 1): ReDim tier(1 To n + 1): ReDim cnt(1 To n + 1)
    usedCnt = 0
    For r = 2 To n
        If IsMatch(d, r, art, col, sz) Then
            If Not Blank(d(r, C_USE)) Then
                usedCnt = usedCnt + 1
            Else
                cv = Trim$(CStr(d(r, C_CARTON))): tv = NumOr(d(r, C_TIER), -1): found = False
                For i = 1 To m
                    If cart(i) = cv And tier(i) = tv Then cnt(i) = cnt(i) + 1: found = True: Exit For
                Next i
                If Not found Then m = m + 1: cart(m) = cv: tier(m) = tv: cnt(m) = 1
            End If
        End If
    Next r
    Dim a As Long, b As Long, t As Long, ts As String
    For a = 1 To m - 1
        For b = 1 To m - a
            If tier(b) < tier(b + 1) Or (tier(b) = tier(b + 1) And Val(cart(b)) > Val(cart(b + 1))) Then
                t = tier(b): tier(b) = tier(b + 1): tier(b + 1) = t
                ts = cart(b): cart(b) = cart(b + 1): cart(b + 1) = ts
                t = cnt(b): cnt(b) = cnt(b + 1): cnt(b + 1) = t
            End If
        Next b
    Next a
    Cartons = m
End Function

Public Function AvailableCount(ByVal art As String, ByVal col As String, ByVal sz As String) As Long
    Dim ws As Worksheet
    If Not StockOk(ws) Then Exit Function
    Dim n As Long: n = LastRowOf(ws)
    If n < 2 Then Exit Function
    Dim d As Variant: d = ws.Range(ws.Cells(1, 1), ws.Cells(n, C_USE)).Value
    Dim r As Long
    For r = 2 To n
        If Blank(d(r, C_USE)) Then
            If IsMatch(d, r, art, col, sz) Then AvailableCount = AvailableCount + 1
        End If
    Next r
End Function

'==================================================================
'  CORE: mark pairs used
'  carton blank -> top tier se, zarurat ho to agle carton se bhi
'  orderNo = website ka (warna ""), channel = Website / Amazon / Other
'==================================================================
Public Function MarkPairs(ByVal art As String, ByVal col As String, ByVal sz As String, _
                          ByVal cartonStr As String, ByVal qty As Long, ByVal dt As Date, _
                          ByVal orderNo As String, ByVal channel As String, _
                          ByRef outMsg As String) As Boolean
    Dim ws As Worksheet
    If Not StockOk(ws) Then outMsg = "Stock sheet theek nahi.": Exit Function
    Dim n As Long: n = LastRowOf(ws)
    If n < 2 Then outMsg = "Stock sheet khaali hai.": Exit Function
    Dim d As Variant: d = ws.Range(ws.Cells(1, 1), ws.Cells(n, C_CHANNEL)).Value
    Dim item As String: item = art & " / " & col & " / " & sz

    Dim cart() As String, tier() As Long, cnt() As Long, usedCnt As Long, m As Long, i As Long, total As Long
    m = Cartons(d, n, art, col, sz, cart, tier, cnt, usedCnt)
    For i = 1 To m: total = total + cnt(i): Next i
    If m = 0 Then outMsg = "Koi available pair nahi: " & item & "  (" & usedCnt & " used)": Exit Function

    ' same website order dobara?
    Dim r As Long
    If orderNo <> "" Then
        Dim already As Long, ok As String: ok = OrderKey(orderNo)
        For r = 2 To n
            If OrderKey(CStr(d(r, C_ORDER))) = ok Then
                If IsMatch(d, r, art, col, sz) Then already = already + 1
            End If
        Next r
        If already > 0 Then
            If Not Confirm(orderNo & " ke liye " & item & " ke " & already & " pair PEHLE SE marked hain." & vbCrLf & _
                           "Phir bhi aur mark karne hain?", "Already Marked") Then
                outMsg = "Kuch mark nahi hua (" & orderNo & " pehle se marked).": Exit Function
            End If
        End If
    End If

    ' kitne milenge?
    Dim inCarton As Long
    cartonStr = Trim$(cartonStr)
    If cartonStr <> "" Then
        For i = 1 To m
            If cart(i) = cartonStr Then inCarton = inCarton + cnt(i)
        Next i
        If inCarton = 0 Then outMsg = "Carton " & cartonStr & " me " & item & " ka koi pair nahi. Cartons dekh lo.": Exit Function
        If inCarton < qty Then
            If Not Confirm("Carton " & cartonStr & " me sirf " & inCarton & " pair hain, aapne " & qty & " maange." & vbCrLf & _
                           "Sirf " & inCarton & " mark karein?", "Kam Pair") Then
                outMsg = "Kuch mark nahi hua.": Exit Function
            End If
            qty = inCarton
        End If
    ElseIf total < qty Then
        If Not Confirm("Sirf " & total & " pair available hain, aapne " & qty & " maange." & vbCrLf & _
                       "Sirf " & total & " mark karein?", "Kam Pair") Then
            outMsg = "Kuch mark nahi hua.": Exit Function
        End If
        qty = total
    End If

    ' order of cartons to take from
    Dim seq() As String, ns As Long
    ReDim seq(1 To m)
    If cartonStr <> "" Then
        ns = 1: seq(1) = cartonStr
    Else
        For i = 1 To m
            Dim dup As Boolean, j As Long: dup = False
            For j = 1 To ns
                If seq(j) = cart(i) Then dup = True: Exit For
            Next j
            If Not dup Then ns = ns + 1: seq(ns) = cart(i)
        Next i
    End If

    ' mark (top tier first inside each carton)
    Dim marked As Long, rows As String, fromTxt As String, s As Long, bestR As Long, bestT As Long
    Fast True
    On Error GoTo fail
    For s = 1 To ns
        Do While marked < qty
            bestR = 0: bestT = -1000000
            For r = 2 To n
                If Blank(d(r, C_USE)) Then
                    If Trim$(CStr(d(r, C_CARTON))) = seq(s) Then
                        If IsMatch(d, r, art, col, sz) Then
                            If NumOr(d(r, C_TIER), -1) > bestT Then bestT = NumOr(d(r, C_TIER), -1): bestR = r
                        End If
                    End If
                End If
            Next r
            If bestR = 0 Then Exit Do
            ws.Cells(bestR, C_USE).Value = dt
            ws.Cells(bestR, C_USE).NumberFormat = DATE_FMT
            ws.Cells(bestR, C_ORDER).NumberFormat = "@"
            ws.Cells(bestR, C_ORDER).Value = orderNo
            ws.Cells(bestR, C_CHANNEL).Value = channel
            d(bestR, C_USE) = dt
            marked = marked + 1
            rows = rows & IIf(rows = "", "", ",") & bestR
            fromTxt = fromTxt & IIf(fromTxt = "", "", ", ") & "C" & seq(s) & "/T" & bestT
        Loop
        If marked >= qty Then Exit For
    Next s
    On Error GoTo 0

    If marked = 0 Then Fast False: outMsg = "Kuch mark nahi hua (" & item & ").": Exit Function

    WriteLog "MARK", art, col, sz, fromTxt, rows, orderNo, channel, dt, marked
    Fast False
    outMsg = marked & " pair USED  (" & Format$(dt, DATE_FMT) & ")" & vbCrLf & _
             item & vbCrLf & "Carton/Tier: " & fromTxt & vbCrLf & "Channel: " & channel & _
             IIf(orderNo <> "", "   Order: " & orderNo, "")
    SaveBook
    MarkPairs = True
    Exit Function
fail:
    Fast False
    outMsg = "Error: " & Err.Description & " (kuch pair mark ho gaye ho sakte hain, Log dekho)."
    If marked > 0 Then WriteLog "MARK", art, col, sz, fromTxt, rows, orderNo, channel, dt, marked
End Function

Private Sub SaveBook()
    If gTest Then Exit Sub
    On Error Resume Next
    ThisWorkbook.Save
End Sub

'==================================================================
'  Log + Undo
'==================================================================
Private Function LogSheet() As Worksheet
    Dim w As Worksheet
    If SheetExists(LOG_SHEET) Then
        Set w = ThisWorkbook.Sheets(LOG_SHEET)
    Else
        Set w = ThisWorkbook.Sheets.Add(After:=ThisWorkbook.Sheets(ThisWorkbook.Sheets.Count))
        w.Name = LOG_SHEET
        w.Range("A1:L1").Value = Array("When", "Who", "Action", "Article", "Color", "Size", "Pairs", _
                                       "Carton/Tier", "Order No", "Channel", "Use Date", "Stock rows")
        w.Range("A1:L1").Font.Bold = True
    End If
    Set LogSheet = w
End Function

Private Sub WriteLog(ByVal action As String, ByVal art As String, ByVal col As String, ByVal sz As String, _
                     ByVal fromTxt As String, ByVal rows As String, ByVal orderNo As String, _
                     ByVal channel As String, ByVal dt As Date, ByVal pairs As Long)
    On Error Resume Next
    Dim w As Worksheet: Set w = LogSheet()
    Dim r As Long: r = LastRowOf(w) + 1
    w.Cells(r, 1).Value = Now: w.Cells(r, 1).NumberFormat = "dd-mmm-yyyy hh:mm"
    w.Cells(r, 2).Value = Application.UserName
    w.Cells(r, 3).Value = action
    w.Cells(r, 4).Value = art: w.Cells(r, 5).Value = col: w.Cells(r, 6).Value = sz
    w.Cells(r, 7).Value = pairs
    w.Cells(r, 8).Value = fromTxt
    w.Cells(r, 9).NumberFormat = "@": w.Cells(r, 9).Value = orderNo
    w.Cells(r, 10).Value = channel
    w.Cells(r, 11).Value = dt: w.Cells(r, 11).NumberFormat = DATE_FMT
    w.Cells(r, 12).NumberFormat = "@": w.Cells(r, 12).Value = rows
End Sub

Public Sub UndoLast()
    On Error GoTo oops
    If Not SheetExists(LOG_SHEET) Then Say "Abhi tak kuch mark nahi hua (Log khaali).", "Undo", True: Exit Sub
    Dim w As Worksheet: Set w = ThisWorkbook.Sheets(LOG_SHEET)
    Dim r As Long
    For r = LastRowOf(w) To 2 Step -1
        If K(w.Cells(r, 3).Value) = "MARK" Then Exit For
    Next r
    If r < 2 Then Say "Undo karne layak kuch nahi mila.", "Undo", True: Exit Sub
    Dim item As String
    item = w.Cells(r, 4).Value & " / " & w.Cells(r, 5).Value & " / " & w.Cells(r, 6).Value & _
           "  x" & w.Cells(r, 7).Value & IIf(Trim$(CStr(w.Cells(r, 9).Value)) <> "", "  (" & w.Cells(r, 9).Value & ")", "")
    If Not Confirm("Ye wapas (UNDO) karna hai?" & vbCrLf & vbCrLf & item & vbCrLf & _
                   "Marked: " & Format$(w.Cells(r, 1).Value, "dd-mmm hh:mm"), "Undo Last") Then Exit Sub
    Dim ws As Worksheet
    If Not StockOk(ws) Then Exit Sub
    Dim p() As String: p = Split(CStr(w.Cells(r, 12).Value), ",")
    Dim i As Long, sr As Long, back As Long
    For i = 0 To UBound(p)
        sr = NumOr(p(i), 0)
        If sr >= 2 Then
            ' sirf wahi row jo abhi bhi isi item ki hai
            If K(ws.Cells(sr, C_ART).Value) = K(w.Cells(r, 4).Value) And K(ws.Cells(sr, C_COL).Value) = K(w.Cells(r, 5).Value) _
               And KS(ws.Cells(sr, C_SIZE).Value) = KS(w.Cells(r, 6).Value) And Not Blank(ws.Cells(sr, C_USE).Value) Then
                ws.Cells(sr, C_USE).ClearContents
                ws.Cells(sr, C_ORDER).ClearContents
                ws.Cells(sr, C_CHANNEL).ClearContents
                back = back + 1
            End If
        End If
    Next i
    w.Cells(r, 3).Value = "MARK (undone)"
    WriteLog "UNDO", CStr(w.Cells(r, 4).Value), CStr(w.Cells(r, 5).Value), CStr(w.Cells(r, 6).Value), _
             CStr(w.Cells(r, 8).Value), CStr(w.Cells(r, 12).Value), CStr(w.Cells(r, 9).Value), CStr(w.Cells(r, 10).Value), Date, back
    SaveBook
    Status "UNDO: " & back & " pair wapas stock me (" & item & ")"
    Say back & " pair wapas stock me aa gaye." & vbCrLf & item, "Undo Done"
    If SheetExists(MENU_SHEET) And Not gTest Then ShowCartonsOnPanel CStr(w.Cells(r, 4).Value), CStr(w.Cells(r, 5).Value), CStr(w.Cells(r, 6).Value), ""
    Exit Sub
oops:
    Oops "UndoLast"
End Sub

'==================================================================
'  channel + order number
'  Website SKU -> order no ZAROORI (Website).  ASIN/Amazon SKU -> Amazon.
'  Dropdown -> order no diya to Website, warna Other.
'==================================================================
Private Function DecideChannel(ByVal kind As String, ByVal givenOrder As String, ByVal what As String, _
                               ByRef orderNo As String, ByRef channel As String) As Boolean
    orderNo = ""
    If Trim$(givenOrder) <> "" And UCase$(Trim$(givenOrder)) <> "KSA-" Then
        orderNo = NormOrder(givenOrder)
        If orderNo = "" Then
            Say "Order No sahi nahi: " & givenOrder & vbCrLf & "Format: KSA-100012-261218", "Galat Order No", True
            Exit Function
        End If
    End If
    If kind = "web" And orderNo = "" Then
        orderNo = AskOrder(what)
        If orderNo = "" Then Say "Website order ke liye order number zaroori hai. Kuch mark nahi hua.", "Cancelled", True: Exit Function
    End If
    If orderNo <> "" Then
        channel = "Website"
    ElseIf kind = "asin" Or kind = "amazon-sku" Then
        channel = "Amazon"
    Else
        channel = "Other"
    End If
    DecideChannel = True
End Function

'==================================================================
'  MENU PANEL
'==================================================================
Private Function Menu() As Worksheet
    Set Menu = ThisWorkbook.Sheets(MENU_SHEET)
End Function

' panel padho. ASIN/SKU bhara ho to Article/Color/Size usi se.
Private Function ReadPanel(ByRef art As String, ByRef col As String, ByRef sz As String, ByRef kind As String) As Boolean
    Dim mnu As Worksheet: Set mnu = Menu()
    Dim code As String: code = Trim$(CStr(mnu.Range(P_CODE).Value))
    kind = ""
    If code <> "" Then
        If Not LookupCode(code, art, col, sz, kind) Then
            Status "Nahi mila: " & code, True
            Say "ASIN / SKU nahi mila: " & code, "Not Found", True
            Exit Function
        End If
        SetPanelItem art, col, sz
        ShowKindHint kind
    Else
        art = Trim$(CStr(mnu.Range(P_ART).Value))
        col = Trim$(CStr(mnu.Range(P_COL).Value))
        sz = KS(mnu.Range(P_SIZE).Value)
        If art = "" Or col = "" Or sz = "" Then
            Status "ASIN / SKU daalo, ya Article, Color, Size choose karo.", True
            Say "ASIN / SKU daalo, ya Article, Color, Size dropdown se choose karo.", "Adhoora", True
            Exit Function
        End If
        ShowKindHint ""
    End If
    ReadPanel = True
End Function

Private Sub SetPanelItem(ByVal art As String, ByVal col As String, ByVal sz As String)
    Dim ev As Boolean: ev = Application.EnableEvents
    Application.EnableEvents = False
    With Menu()
        .Range(P_ART).Value = art: .Range(P_COL).Value = col: .Range(P_SIZE).Value = sz
    End With
    Application.EnableEvents = ev
End Sub

Private Sub ShowKindHint(ByVal kind As String)
    With Menu().Range(P_HINT)
        Select Case kind
            Case "web": .Value = "WEBSITE order: Order No zaroori": .Font.Color = RGB(165, 101, 47)
            Case "asin": .Value = "Amazon (ASIN)": .Font.Color = RGB(0, 90, 160)
            Case "amazon-sku": .Value = "Amazon (seller SKU)": .Font.Color = RGB(0, 90, 160)
            Case Else: .Value = "(ASIN / Amazon SKU / Website SKU)": .Font.Color = RGB(120, 120, 120)
        End Select
        .Font.Bold = (kind <> "")
    End With
End Sub

' cartons ki list Menu par (F:H)
Public Sub ShowCartonsOnPanel(ByVal art As String, ByVal col As String, ByVal sz As String, ByVal kind As String)
    Dim ws As Worksheet
    If Not StockOk(ws) Then Exit Sub
    Dim n As Long: n = LastRowOf(ws)
    Dim d As Variant: d = ws.Range(ws.Cells(1, 1), ws.Cells(n, C_CHANNEL)).Value
    Dim cart() As String, tier() As Long, cnt() As Long, usedCnt As Long, m As Long, i As Long, total As Long
    m = Cartons(d, n, art, col, sz, cart, tier, cnt, usedCnt)

    Dim mnu As Worksheet: Set mnu = Menu()
    mnu.Range(R_CLEAR).ClearContents
    mnu.Range(R_CLEAR).Interior.ColorIndex = xlNone
    mnu.Range(R_CLEAR).Font.Bold = False
    Dim top As Range: Set top = mnu.Range(R_TOP)
    top.Offset(-1, 0).Value = art & " / " & col & " / " & sz & "   " & WebSku(art, col, sz)
    top.Offset(-1, 0).Font.Bold = True
    top.Resize(1, 3).Value = Array("Tier", "Carton", "Pairs")
    top.Resize(1, 3).Font.Bold = True
    top.Resize(1, 3).Interior.Color = RGB(43, 29, 20)
    top.Resize(1, 3).Font.Color = RGB(255, 255, 255)
    For i = 1 To m
        top.Offset(i, 0).Value = tier(i)
        top.Offset(i, 1).Value = cart(i)
        top.Offset(i, 2).Value = cnt(i)
        If tier(i) = tier(1) Then top.Offset(i, 0).Resize(1, 3).Interior.Color = RGB(226, 239, 218)
        total = total + cnt(i)
    Next i
    top.Offset(m + 1, 0).Value = "Available: " & total & "   Used: " & usedCnt
    top.Offset(m + 1, 0).Font.Bold = True
    If m > 0 Then top.Offset(m + 2, 0).Value = "Green = TOP TIER (pehle yahan se)"
    If m = 0 Then
        Status "Koi pair available nahi: " & art & " / " & col & " / " & sz, True
    Else
        Status total & " pair available: " & art & " / " & col & " / " & sz & IIf(kind = "web", "   (website order)", "")
    End If
End Sub

'============ PANEL buttons ============
Public Sub ShowCartonsFromPanel()
    On Error GoTo oops
    Dim art As String, col As String, sz As String, kind As String
    If Not ReadPanel(art, col, sz, kind) Then Exit Sub
    ShowCartonsOnPanel art, col, sz, kind
    Exit Sub
oops:
    Oops "ShowCartonsFromPanel"
End Sub

Public Sub MarkUsedFromPanel()
    On Error GoTo oops
    Dim mnu As Worksheet: Set mnu = Menu()
    Dim art As String, col As String, sz As String, kind As String
    If Not ReadPanel(art, col, sz, kind) Then Exit Sub

    Dim qty As Long: qty = NumOr(mnu.Range(P_QTY).Value, 1)
    If Not Blank(mnu.Range(P_QTY).Value) And Not IsNumeric(mnu.Range(P_QTY).Value) Then
        Status "Quantity me number daalo.", True: Say "Quantity me number daalo.", "Invalid", True: Exit Sub
    End If
    If qty < 1 Then qty = 1
    If qty > 24 Then
        If Not Confirm(qty & " pair ek saath? Sahi hai?", "Badi Quantity") Then Exit Sub
    End If

    Dim dt As Date, dv As Variant: dv = mnu.Range(P_DATE).Value
    If Blank(dv) Then
        dt = Date
    ElseIf IsDate(dv) Then
        dt = CDate(dv)
    Else
        Status "Date galat hai.", True: Say "Date galat hai.", "Invalid", True: Exit Sub
    End If
    If dt > Date + 1 Then
        If Not Confirm("Date aage ki hai (" & Format$(dt, DATE_FMT) & "). Sahi hai?", "Date Check") Then Exit Sub
    End If

    If AvailableCount(art, col, sz) = 0 Then
        ShowCartonsOnPanel art, col, sz, kind
        Status "Koi pair available nahi: " & art & " / " & col & " / " & sz, True
        Say "Koi available pair nahi: " & art & " / " & col & " / " & sz, "Nothing Marked", True
        Exit Sub
    End If

    Dim orderNo As String, channel As String
    If Not DecideChannel(kind, CStr(mnu.Range(P_ORDER).Value), art & " / " & col & " / " & sz, orderNo, channel) Then
        Status "Kuch mark nahi hua (order number).", True: Exit Sub
    End If

    Dim outMsg As String
    If MarkPairs(art, col, sz, CStr(mnu.Range(P_CARTON).Value), qty, dt, orderNo, channel, outMsg) Then
        Dim ev As Boolean: ev = Application.EnableEvents
        Application.EnableEvents = False
        mnu.Range(P_CODE).ClearContents
        mnu.Range(P_ORDER).ClearContents
        mnu.Range(P_CARTON).ClearContents
        mnu.Range(P_QTY).Value = 1
        Application.EnableEvents = ev
        ShowCartonsOnPanel art, col, sz, kind
        Status outMsg
        Say outMsg, "Update Complete"
    Else
        Status outMsg, True
        Say outMsg, "Nothing Marked", True
    End If
    Exit Sub
oops:
    Oops "MarkUsedFromPanel"
End Sub

Public Sub ClearPanel()
    On Error GoTo oops
    Dim ev As Boolean: ev = Application.EnableEvents
    Application.EnableEvents = False
    With Menu()
        .Range(P_CODE & "," & P_ART & "," & P_COL & "," & P_SIZE & "," & P_CARTON & "," & P_ORDER).ClearContents
        .Range(P_QTY).Value = 1
        .Range(P_DATE).Value = Date
        .Range(R_CLEAR).ClearContents
        .Range(R_CLEAR).Interior.ColorIndex = xlNone
        .Range(P_STATUS).ClearContents
    End With
    ShowKindHint ""
    Application.EnableEvents = ev
    Menu().Range(P_CODE).Select
    Exit Sub
oops:
    Oops "ClearPanel"
End Sub

' Menu sheet ke Worksheet_Change se aata hai: box bharte hi cartons dikh jaate hain
Public Sub PanelChanged(ByVal addr As String)
    On Error GoTo done
    Dim mnu As Worksheet: Set mnu = Menu()
    Dim art As String, col As String, sz As String, kind As String
    addr = Replace(addr, "$", "")
    If addr = P_CODE Then
        If Trim$(CStr(mnu.Range(P_CODE).Value)) = "" Then Exit Sub
        If ReadPanel(art, col, sz, kind) Then
            ShowCartonsOnPanel art, col, sz, kind
            If kind = "web" Then mnu.Range(P_ORDER).Select Else mnu.Range(P_CARTON).Select
        End If
    ElseIf addr = P_ART Or addr = P_COL Or addr = P_SIZE Then
        Application.EnableEvents = False
        mnu.Range(P_CODE).ClearContents
        Application.EnableEvents = True
        If Trim$(CStr(mnu.Range(P_ART).Value)) <> "" And Trim$(CStr(mnu.Range(P_COL).Value)) <> "" _
           And Trim$(CStr(mnu.Range(P_SIZE).Value)) <> "" Then
            If ReadPanel(art, col, sz, kind) Then ShowCartonsOnPanel art, col, sz, kind
        End If
    End If
done:
    Application.EnableEvents = True
End Sub

'==================================================================
'  popup versions (purane buttons, Alt+F8)
'==================================================================
Private Function AskItem(ByVal title As String, ByRef art As String, ByRef col As String, _
                         ByRef sz As String, ByRef kind As String) As Boolean
    Dim code As String
    code = Trim$(Ask("ASIN, Amazon SKU ya Website SKU (jaise LC-1473-BLK-40) paste karo." & vbCrLf & vbCrLf & _
                     "Article/Color/Size se dhoondhna hai to khaali chhodkar OK dabao.", title))
    kind = ""
    If code <> "" Then
        If Not LookupCode(code, art, col, sz, kind) Then Say "Nahi mila: " & code, "Not Found", True: Exit Function
        AskItem = True: Exit Function
    End If
    Dim s As String
    s = Trim$(Ask("Article, Color, Size - comma se:" & vbCrLf & "jaise: 1473, Black, 41", title, ", , "))
    If s = "" Or s = ", ," Or s = ", , " Then Exit Function
    Dim p() As String: p = Split(s, ",")
    If UBound(p) < 2 Then Say "Teeno comma se daalo.", "Adhoora", True: Exit Function
    art = Trim$(p(0)): col = Trim$(p(1)): sz = KS(p(2))
    AskItem = True
End Function

Public Sub SearchByASIN()
    On Error GoTo oops
    Dim code As String
    code = Trim$(Ask("ASIN, Amazon SKU ya Website SKU paste karo:", "Search"))
    If code = "" Then Exit Sub
    Dim art As String, col As String, sz As String, kind As String
    If Not LookupCode(code, art, col, sz, kind) Then Say "Nahi mila: " & code, "Not Found", True: Exit Sub
    Say "Code    : " & K(code) & "  (" & IIf(kind = "web", "Website", "Amazon") & ")" & vbCrLf & _
        "Article : " & art & vbCrLf & "Color   : " & col & vbCrLf & "Size    : " & sz & vbCrLf & _
        "Website SKU : " & WebSku(art, col, sz), "Product Found"
    Exit Sub
oops:
    Oops "SearchByASIN"
End Sub

Public Sub SearchCartons()
    On Error GoTo oops
    Dim art As String, col As String, sz As String, kind As String
    If Not AskItem("Carton Search", art, col, sz, kind) Then Exit Sub
    If SheetExists(MENU_SHEET) Then SetPanelItem art, col, sz: ShowCartonsOnPanel art, col, sz, kind
    If Not Confirm("Cartons Menu par dikh rahe hain." & vbCrLf & "Ab pair USED mark karne hain? (date aaj ki)", "Mark Used?") Then Exit Sub
    PopupMark art, col, sz, kind, Date
    Exit Sub
oops:
    Oops "SearchCartons"
End Sub

Public Sub UpdateUsed()
    On Error GoTo oops
    Dim art As String, col As String, sz As String, kind As String
    If Not AskItem("Update Used", art, col, sz, kind) Then Exit Sub
    Dim ds As String: ds = Trim$(Ask("Date (dd-mmm-yyyy):", "Update - Date", Format$(Date, DATE_FMT)))
    If ds = "" Then Exit Sub
    If Not IsDate(ds) Then Say "Date galat.", "Invalid", True: Exit Sub
    PopupMark art, col, sz, kind, CDate(ds)
    Exit Sub
oops:
    Oops "UpdateUsed"
End Sub

Private Sub PopupMark(ByVal art As String, ByVal col As String, ByVal sz As String, ByVal kind As String, ByVal dt As Date)
    If AvailableCount(art, col, sz) = 0 Then Say "Koi available pair nahi: " & art & " / " & col & " / " & sz, "Nothing Marked", True: Exit Sub
    Dim orderNo As String, channel As String
    If Not DecideChannel(kind, "", art & " / " & col & " / " & sz, orderNo, channel) Then Exit Sub
    Dim cartonStr As String
    cartonStr = Trim$(Ask("Kis carton se? (khaali = TOP TIER se)", "Carton (" & art & "/" & col & "/" & sz & ")"))
    Dim qStr As String: qStr = Trim$(Ask("Kitne pair?", "Quantity", "1"))
    If qStr = "" Then Exit Sub
    If Not IsNumeric(qStr) Then Say "Number daalo.", "Invalid", True: Exit Sub
    Dim qty As Long: qty = CLng(qStr): If qty < 1 Then Exit Sub
    Dim outMsg As String
    If MarkPairs(art, col, sz, cartonStr, qty, dt, orderNo, channel, outMsg) Then
        Status outMsg: Say outMsg, "Update Complete"
        If SheetExists(MENU_SHEET) And Not gTest Then ShowCartonsOnPanel art, col, sz, kind
    Else
        Status outMsg, True: Say outMsg, "Nothing Marked", True
    End If
End Sub

'============ Purani dates ek format me ============
Public Sub NormalizeDates()
    On Error GoTo oops
    Dim ws As Worksheet
    If Not StockOk(ws) Then Exit Sub
    Dim n As Long: n = LastRowOf(ws)
    Dim r As Long, cnt As Long
    For r = 2 To n
        If Not Blank(ws.Cells(r, C_USE).Value) Then
            If IsDate(ws.Cells(r, C_USE).Value) Then ws.Cells(r, C_USE).NumberFormat = DATE_FMT: cnt = cnt + 1
        End If
    Next r
    Say cnt & " date cells " & DATE_FMT & " format me set ki.", "Dates Normalized"
    SaveBook
    Exit Sub
oops:
    Oops "NormalizeDates"
End Sub

'============ Website SKU sheet ============
Public Sub BuildSkuSheet()
    On Error GoTo oops
    Dim ws As Worksheet
    If Not StockOk(ws) Then Exit Sub
    Dim w As Worksheet
    If SheetExists(SKU_SHEET) Then
        Set w = ThisWorkbook.Sheets(SKU_SHEET): w.Cells.Clear
    Else
        Set w = ThisWorkbook.Sheets.Add(After:=ThisWorkbook.Sheets(ThisWorkbook.Sheets.Count))
        w.Name = SKU_SHEET
    End If
    w.Range("A1:E1").Value = Array("Website SKU", "Article", "Color", "Size", "Available now")
    w.Range("A1:E1").Font.Bold = True

    Dim n As Long: n = LastRowOf(ws)
    Dim d As Variant: d = ws.Range(ws.Cells(1, 1), ws.Cells(n, C_USE)).Value
    Dim keys As Collection: Set keys = New Collection
    Dim r As Long, sku As String, i As Long, idx As Long
    Dim skus() As String, arts() As String, cols() As String, szs() As String, av() As Long
    ReDim skus(1 To n): ReDim arts(1 To n): ReDim cols(1 To n): ReDim szs(1 To n): ReDim av(1 To n)
    Dim m As Long
    For r = 2 To n
        sku = WebSku(CStr(d(r, C_ART)), CStr(d(r, C_COL)), CStr(d(r, C_SIZE)))
        If sku <> "" Then
            idx = 0
            For i = 1 To m
                If skus(i) = sku Then idx = i: Exit For
            Next i
            If idx = 0 Then
                m = m + 1: idx = m
                skus(m) = sku: arts(m) = CStr(d(r, C_ART)): cols(m) = CStr(d(r, C_COL)): szs(m) = KS(d(r, C_SIZE))
            End If
            If Blank(d(r, C_USE)) Then av(idx) = av(idx) + 1
        End If
    Next r
    ' sort by SKU
    Dim a As Long, b As Long, t As String, tl As Long
    For a = 1 To m - 1
        For b = 1 To m - a
            If skus(b) > skus(b + 1) Then
                t = skus(b): skus(b) = skus(b + 1): skus(b + 1) = t
                t = arts(b): arts(b) = arts(b + 1): arts(b + 1) = t
                t = cols(b): cols(b) = cols(b + 1): cols(b + 1) = t
                t = szs(b): szs(b) = szs(b + 1): szs(b + 1) = t
                tl = av(b): av(b) = av(b + 1): av(b + 1) = tl
            End If
        Next b
    Next a
    For i = 1 To m
        w.Cells(i + 1, 1).Value = skus(i): w.Cells(i + 1, 2).Value = arts(i)
        w.Cells(i + 1, 3).Value = cols(i): w.Cells(i + 1, 4).Value = Val(szs(i)): w.Cells(i + 1, 5).Value = av(i)
    Next i
    On Error Resume Next
    w.Columns("A:E").AutoFit
    On Error GoTo 0
    Status m & " website SKU '" & SKU_SHEET & "' sheet me."
    Exit Sub
oops:
    Oops "BuildSkuSheet"
End Sub

'==================================================================
'  SETUP: panel + dropdowns + buttons (ek baar chalao)
'==================================================================
Public Sub Setup()
    On Error GoTo oops
    Dim ws As Worksheet
    If Not StockOk(ws) Then Exit Sub
    Dim mnu As Worksheet
    If SheetExists(MENU_SHEET) Then
        Set mnu = ThisWorkbook.Sheets(MENU_SHEET)
    Else
        Set mnu = ThisWorkbook.Sheets.Add(Before:=ThisWorkbook.Sheets(1)): mnu.Name = MENU_SHEET
    End If
    Application.EnableEvents = False

    On Error Resume Next
    Dim shp As Shape
    For Each shp In mnu.Shapes
        If shp.Type = msoFormControl Or Left$(shp.Name, 3) = "btn" Then shp.Delete
    Next shp
    On Error GoTo 0
    mnu.Cells.Clear
    mnu.Cells.Font.Name = "Calibri": mnu.Cells.Font.Size = 11
    mnu.Columns("A").ColumnWidth = 2
    mnu.Columns("B").ColumnWidth = 22
    mnu.Columns("C").ColumnWidth = 24
    mnu.Columns("D").ColumnWidth = 30
    mnu.Columns("E").ColumnWidth = 2
    mnu.Columns("F:H").ColumnWidth = 10

    With mnu.Range("B2")
        .Value = "LEE COOPER  -  STOCK TOOL  v6": .Font.Size = 16: .Font.Bold = True: .Font.Color = RGB(43, 29, 20)
    End With
    mnu.Range("B3").Value = "1) ASIN / SKU daalo (ya Article, Color, Size)   2) Website order ho to Order No   3) MARK USED"
    mnu.Range("B3").Font.Italic = True: mnu.Range("B3").Font.Color = RGB(90, 90, 90)

    mnu.Range("B5:B12").Value = Application.Transpose(Array("ASIN / SKU :", "Article :", "Color :", "Size :", _
                                                             "Carton :", "Quantity :", "Date :", "Website Order No :"))
    mnu.Range("B5:B12").Font.Bold = True
    mnu.Range("B5:B12").HorizontalAlignment = xlRight
    mnu.Range("D9").Value = "(khaali = TOP TIER se)"
    mnu.Range("D12").Value = "(sirf website: KSA-100012-261218)"
    mnu.Range("D9,D12").Font.Italic = True: mnu.Range("D9,D12").Font.Size = 9
    mnu.Range("D9,D12").Font.Color = RGB(120, 120, 120)

    Dim inRng As Range: Set inRng = mnu.Range("C5:C12")
    inRng.Interior.Color = RGB(255, 249, 219)
    inRng.Borders.LineStyle = xlContinuous
    inRng.Borders.Color = RGB(190, 170, 140)
    mnu.Range(P_CODE).Interior.Color = RGB(250, 236, 205)
    mnu.Range(P_ORDER).Interior.Color = RGB(250, 236, 205)
    mnu.Range(P_CODE).NumberFormat = "@"
    mnu.Range(P_ORDER).NumberFormat = "@"
    mnu.Range(P_CARTON).NumberFormat = "@"

    AddList mnu.Range(P_ART), ColList(C_ART, True)
    AddList mnu.Range(P_COL), ColList(C_COL, False)
    AddList mnu.Range(P_SIZE), ColList(C_SIZE, True)

    mnu.Range(P_QTY).Value = 1
    mnu.Range(P_DATE).Value = Date
    mnu.Range(P_DATE).NumberFormat = DATE_FMT
    ShowKindHint ""

    mnu.Range("B13").Value = "Status:": mnu.Range("B13").Font.Color = RGB(120, 120, 120)

    ' buttons
    Dim x As Double: x = mnu.Range("B16").Left
    Dim y As Double: y = mnu.Range("B16").Top
    AddBtn mnu, "MARK USED", "MarkUsedFromPanel", x, y, 150, 36
    AddBtn mnu, "Show Cartons", "ShowCartonsFromPanel", x + 160, y, 120, 36
    AddBtn mnu, "Clear", "ClearPanel", x + 290, y, 80, 36
    AddBtn mnu, "UNDO LAST", "UndoLast", x + 380, y, 100, 36
    AddBtn mnu, "Search (popup)", "SearchByASIN", x, y + 46, 150, 26
    AddBtn mnu, "Carton Search (popup)", "SearchCartons", x + 160, y + 46, 150, 26
    AddBtn mnu, "Refresh Website SKUs", "BuildSkuSheet", x + 320, y + 46, 160, 26
    AddBtn mnu, "Fix Date Format", "NormalizeDates", x, y + 78, 150, 26

    BuildSkuSheet
    Dim lw As Worksheet: Set lw = LogSheet()
    Application.EnableEvents = True
    mnu.Activate
    mnu.Range(P_CODE).Select
    Status "Setup done (v6). ASIN / SKU daal ke shuru karo."
    Say "Setup done (v6)!" & vbCrLf & "Menu par panel + buttons ready hain.", "Setup"
    Exit Sub
oops:
    Oops "Setup"
End Sub

' unique sorted list from ASIN + Stock sheets (dropdowns)
Private Function ColList(ByVal stockCol As Long, ByVal asNumber As Boolean) As String
    Dim keys As Collection: Set keys = New Collection
    Dim r As Long, v As String, d As Variant, n As Long
    On Error Resume Next
    If SheetExists(ASIN_SHEET) Then
        Dim wa As Worksheet: Set wa = ThisWorkbook.Sheets(ASIN_SHEET)
        n = LastRowOf(wa)
        For r = 2 To n
            v = Trim$(CStr(wa.Cells(r, stockCol + 2).Value))
            If v <> "" Then keys.Add v, UCase$(v)
        Next r
    End If
    Dim ws As Worksheet: Set ws = ThisWorkbook.Sheets(STOCK_SHEET)
    n = LastRowOf(ws)
    d = ws.Range(ws.Cells(1, stockCol), ws.Cells(n, stockCol)).Value
    For r = 2 To n
        v = Trim$(CStr(d(r, 1)))
        If v <> "" Then keys.Add v, UCase$(v)
    Next r
    On Error GoTo 0
    Dim m As Long: m = keys.Count
    If m = 0 Then ColList = "": Exit Function
    Dim arr() As String: ReDim arr(0 To m - 1)
    Dim i As Long, j As Long, tmp As String, swap As Boolean
    For i = 1 To m: arr(i - 1) = keys.Item(i): Next i
    For i = 0 To m - 2
        For j = 0 To m - 2 - i
            If asNumber Then swap = (Val(arr(j)) > Val(arr(j + 1))) Else swap = (arr(j) > arr(j + 1))
            If swap Then tmp = arr(j): arr(j) = arr(j + 1): arr(j + 1) = tmp
        Next j
    Next i
    ColList = Join(arr, ",")
End Function

Private Sub AddList(rng As Range, ByVal listStr As String)
    On Error Resume Next
    With rng.Validation
        .Delete
        If listStr <> "" Then
            .Add Type:=xlValidateList, AlertStyle:=xlValidAlertStop, Formula1:=listStr
            .InCellDropdown = True
        End If
    End With
End Sub

Private Sub AddBtn(ws As Worksheet, ByVal cap As String, ByVal macro As String, _
                   ByVal x As Double, ByVal y As Double, ByVal w As Double, ByVal h As Double)
    On Error Resume Next
    Dim b As Object
    Set b = ws.Buttons.Add(x, y, w, h)
    b.Caption = cap
    b.OnAction = macro
    b.Name = "btn_" & macro
    b.Font.Bold = True
End Sub
