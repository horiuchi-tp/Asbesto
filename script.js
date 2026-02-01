// ★★★ GASのURL (指定されたもの) ★★★
const API_URL = "https://script.google.com/macros/s/AKfycbwwHjZ4iM4LxFIMUT1FnMczyf8DrIt5qM-4_2c2p2x_pC2uAzNiUcOmo1Qe1DPJwxwU/exec";

window.addEventListener('DOMContentLoaded', (event) => {
    
    // --- グローバル変数 ---
    let html5QrCode = null;

    // --- 関数定義 ---
    
    /** ログイン処理 (fetch使用) */
    function handleLogin() {
        const loginCode = document.getElementById('loginOperatorCode').value;
        if (!loginCode) {
            alert('担当者コードを入力してください。');
            return;
        }

        const loginButton = document.getElementById('loginButton');
        const loginStatus = document.getElementById('login-status');
        loginButton.disabled = true;
        loginStatus.textContent = '認証中...';
        loginStatus.className = 'loading';
        loginStatus.style.display = 'block';

        // ★ GAS API へ Login リクエスト送信
        fetch(API_URL, {
            method: 'POST',
            body: JSON.stringify({ 
                action: 'login', 
                operatorCode: loginCode 
            })
        })
        .then(res => res.json())
        .then(response => {
            if (response.success) {
                document.getElementById('login-view').style.display = 'none';
                document.getElementById('report-view').style.display = 'block';
                document.getElementById('operatorCode').value = loginCode;
                document.getElementById('operatorName').value = response.operatorName;
                
                if (response.savedEmail) {
                    document.getElementById('email').value = response.savedEmail;
                }

                localStorage.setItem('savedOperatorCode', loginCode);
                document.getElementById('welcome-message').textContent = 'ようこそ、' + response.operatorName + ' さん';
                setDefaultValues();
            } else {
                loginStatus.textContent = response.message;
                loginStatus.className = 'error';
                loginButton.disabled = false;
            }
        })
        .catch(error => {
            loginStatus.textContent = '通信エラー: ' + error.message;
            loginStatus.className = 'error';
            loginButton.disabled = false;
        });
    }

    /** フォーム送信処理 (fetch使用) */
    function handleFormSubmit(e) {
        e.preventDefault();
        clearAllErrors();
        const validationErrors = validateForm();
        if (validationErrors.length > 0) {
            showErrors(validationErrors);
            alert('必須項目を入力または選択してください。');
            return;
        }

        const submitButton = document.getElementById('submitButton');
        submitButton.disabled = true;
        const statusDiv = document.getElementById('status');
        statusDiv.textContent = '登録中...';
        statusDiv.className = 'loading';
        statusDiv.style.display = 'block';

        const formData = Object.fromEntries(new FormData(document.getElementById('reportForm')).entries());
        
        // チェックボックスの値を配列として取得
        formData.materials = Array.from(document.querySelectorAll('input[name="materials"]:checked')).map(cb => cb.value);
        formData.methods = Array.from(document.querySelectorAll('input[name="methods"]:checked')).map(cb => cb.value);

        // ★ GAS API へ Submit リクエスト送信
        fetch(API_URL, {
            method: 'POST',
            body: JSON.stringify({ 
                action: 'submit', 
                formData: formData 
            })
        })
        .then(res => res.json())
        .then(response => {
            if (response.status === 'success') {
                statusDiv.textContent = `受注番号: ${response.orderNumber} の報告が完了しました。`;
                statusDiv.className = 'success';
                document.getElementById('reportForm').reset();
                setDefaultValues(); 
                document.getElementById('operatorCode').value = localStorage.getItem('savedOperatorCode') || '';
                
                const loggedInName = document.getElementById('operatorName').value;
                document.getElementById('welcome-message').textContent = 'ようこそ、' + loggedInName + ' さん';
                
                if (formData.email) {
                   document.getElementById('email').value = formData.email;
                }

                submitButton.disabled = false;
            } else {
                statusDiv.textContent = 'エラーが発生しました: ' + response.message;
                statusDiv.className = 'error';
                submitButton.disabled = false;
            }
        })
        .catch(error => {
            statusDiv.textContent = '通信エラー: ' + error.message;
            statusDiv.className = 'error';
            submitButton.disabled = false;
        });
    }

    /** QRスキャナー起動 */
    function startQrScanner() {
        document.getElementById('report-view').style.display = 'none';
        document.getElementById('qr-modal').style.display = 'flex';

        if (!html5QrCode) {
            html5QrCode = new Html5Qrcode("qr-reader");
        }
        
        const qrScannerConfig = {
            fps: 10,
            qrbox: { width: 250, height: 250 },
            advanced: [{
                focusMode: "continuous"
            }]
        };

        html5QrCode.start(
            { facingMode: "environment" }, 
            qrScannerConfig,
            onScanSuccess,
            (errorMessage) => { /* スキャン失敗時は何もしない */ }
        ).catch(err => {
            alert("カメラの起動に失敗しました。カメラのアクセスを許可してください。");
            stopQrScanner();
        });
    }
    
    /** QRスキャナー停止 */
    function stopQrScanner() {
        if (html5QrCode && html5QrCode.isScanning) {
            html5QrCode.stop().catch(err => {
                console.error("スキャナの停止に失敗しました", err);
            });
        }
        document.getElementById('report-view').style.display = 'block';
        document.getElementById('qr-modal').style.display = 'none';
    }

    /** QRスキャン成功時 */
    function onScanSuccess(decodedText, decodedResult) {
        console.log(`スキャン結果: ${decodedText}`);
        const parts = decodedText.split(',');
        
        if (parts.length >= 4) {
            document.getElementById('orderNumber').value = parts[0].trim();
            document.getElementById('customerName').value = parts[2].trim();
            document.getElementById('address').value = parts[3].trim();
        } else {
            alert('QRコードの形式が正しくありません。\n受注番号,電話番号,顧客名,住所 の4つの情報がカンマ区切りで含まれているか確認してください。');
        }
        
        stopQrScanner();
    }

    /** フォーム入力検証 */
    function validateForm() {
        const errors = [];
        const requiredFields = [
            'operatorCode', 'visitDate', 'orderNumber', 'customerName', 
            'address', 'constructionYear', 'floorArea'
        ];
        requiredFields.forEach(id => {
            if (!document.getElementById(id).value) {
                errors.push(id);
            }
        });
        if (document.querySelectorAll('input[name="materials"]:checked').length === 0) {
            errors.push('materialsGroup');
        }
        if (document.querySelectorAll('input[name="methods"]:checked').length === 0) {
            errors.push('methodsGroup');
        }
        
        return errors;
    }

    /** エラー表示用の関数 */
    function showErrors(errorIds) {
        errorIds.forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                const classToApply = el.classList.contains('choice-group') ? 'group-error' : 'input-error';
                el.classList.add(classToApply);
            }
        });
    }

    function clearAllErrors() {
        document.querySelectorAll('.input-error, .group-error').forEach(el => {
            el.classList.remove('input-error', 'group-error');
        });
    }

    /** デフォルト値設定 */
    function setDefaultValues() {
        const today = new Date();
        const yyyy = today.getFullYear();
        const mm = String(today.getMonth() + 1).padStart(2, '0');
        const dd = String(today.getDate()).padStart(2, '0');
        document.getElementById('visitDate').value = `${yyyy}-${mm}-${dd}`;
    }
    
    // --- 初期化処理 ---
    
    document.getElementById('loginButton').addEventListener('click', handleLogin);
    document.getElementById('reportForm').addEventListener('submit', handleFormSubmit);
    document.querySelector('.qr-icon').addEventListener('click', startQrScanner);
    document.getElementById('qr-close-btn').addEventListener('click', stopQrScanner);

    // ログイン画面の担当者コードを読み込み
    const savedCode = localStorage.getItem('savedOperatorCode');
    if (savedCode) {
        document.getElementById('loginOperatorCode').value = savedCode;
    }
});