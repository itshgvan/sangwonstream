// Dịch trang Admin sang tiếng Anh bằng từ điển cụm từ (khớp cụm dài trước).
// Khi ngôn ngữ = 'en' thì DOM của trang admin, alert/confirm/prompt đều được dịch; 'vi' thì giữ nguyên bản gốc.
const PAIRS = [
  ['Đăng nhập quản trị', 'Admin login'], ['Đăng nhập', 'Log in'], ['Đăng xuất', 'Log out'], ['Mật khẩu', 'Password'],
  ['Tài khoản này chưa được cấp quyền admin.', 'This account has not been granted admin access.'],
  ['Quản trị hệ thống', 'System administration'], ['QUẢN TRỊ', 'ADMIN'], ['NỀN TẢNG', 'PLATFORMS'], ['HỆ THỐNG', 'SYSTEM'],
  ['◫ Tổng quan', '◫ Dashboard'], ['Tổng quan', 'Overview'],
  ['▶ YouTube · Nhóm nội dung', '▶ YouTube · Content groups'], ['▦ Quản lý nhóm / Era', '▦ Manage groups / Eras'],
  ['↻ Đồng bộ & nhật ký', '↻ Sync & logs'], ['Đồng bộ & nhật ký', 'Sync & logs'],
  ['✎ Snapshot thủ công', '✎ Manual snapshots'], ['⇅ Nhập / xuất CSV', '⇅ Import / export CSV'], ['Nhập / xuất CSV', 'Import / export CSV'],
  ['◇ Cột mốc', '◇ Milestones'], ['⚙ Cài đặt', '⚙ Settings'],
  ['Trạng thái thu thập dữ liệu và quản lý nội dung.', 'Data collection status and content management.'],
  ['↻ Đồng bộ ngay', '↻ Sync now'],
  ['Lịch tự động dự kiến chạy hằng ngày lúc 00:05 (giờ Việt Nam). Admin không cần nhập Snapshot hằng ngày.', 'The automatic job is scheduled daily at 00:05 (Vietnam time). Admins don’t need to enter snapshots every day.'],
  ['SoundCloud · bài đang theo dõi', 'SoundCloud · tracked songs'], ['YouTube · video đang theo dõi', 'YouTube · tracked videos'],
  ['Tổng Snapshot đã lưu', 'Total snapshots saved'], ['Đồng bộ gần nhất', 'Last sync'], ['Chưa ghi nhận', 'Not recorded yet'],
  ['⚠ Chưa có lần đồng bộ thành công gần đây (trong 30 giờ). Kiểm tra Cron, secrets và nhật ký.', '⚠ No successful sync in the last 30 hours. Check Cron, secrets and the logs.'],
  ['✓ Có lần đồng bộ thành công trong vòng 30 giờ.', '✓ A sync succeeded within the last 30 hours.'],
  ['Lịch sử đồng bộ', 'Sync history'], ['Chưa có lịch sử đồng bộ.', 'No sync history yet.'],
  ['Đồng bộ ngay sẽ lấy số liệu hiện tại từ API cho tất cả nội dung đang hoạt động. Không thể tái tạo lượt xem/lượt phát lịch sử của những ngày trước nếu ngày đó chưa từng được ghi Snapshot.',
   'Sync now fetches current numbers from the API for all active items. Past views/plays cannot be reconstructed for days that never had a snapshot.'],
  ['Đang gọi Edge Function daily-sync…', 'Calling Edge Function daily-sync…'], ['Đang gọi daily-sync…', 'Calling daily-sync…'],
  ['Đang đồng bộ…', 'Syncing…'], ['Hoàn tất:', 'Done:'], ['thành công ·', 'succeeded ·'], ['thành công,', 'succeeded,'],
  ['lỗi ·', 'failed ·'], ['lỗi,', 'failed,'], ['chờ lượt sau.', 'deferred to the next run.'],
  ['Đồng bộ thất bại:', 'Sync failed:'], ['. Kiểm tra quyền admin, Edge Function và secrets.', '. Check admin permission, the Edge Function and secrets.'],
  ['Theo dõi từng lượt chạy và từng nội dung.', 'Track each run and each item.'],
  ['Đồng bộ tự động dự kiến lúc 00:05', 'Automatic sync is scheduled for 00:05'],
  ['job bù chạy định kỳ. Trạng thái thực tế cần căn cứ nhật ký bên dưới.', 'a catch-up job runs periodically. Check the logs below for the real status.'],
  ['Nền tảng / nội dung', 'Platform / item'], ['Tổng kết', 'Summary'], ['Từng mục', 'Per item'], ['Chưa có nhật ký.', 'No logs yet.'], ['Lỗi:', 'Error:'],
  ['Thời gian', 'Time'], ['Chi tiết', 'Details'], ['Loại', 'Type'], ['Nền tảng', 'Platform'], ['Trạng thái', 'Status'],
  ['Nội dung', 'Content'], ['Phân loại', 'Category'], ['Thao tác', 'Actions'], ['Video quảng cáo', 'Promo video'],
  ['(đã lưu trữ)', '(archived)'], ['Đã lưu trữ', 'Archived'], ['đã lưu trữ', 'archived'], ['Đang theo dõi', 'Tracking'],
  ['Sửa', 'Edit'], ['Khôi phục', 'Restore'], ['Lưu trữ', 'Archive'],
  ['Chưa có nội dung trong nhóm này.', 'No content in this group yet.'],
  ['Nghệ sĩ / kênh', 'Artist / channel'], ['Era (nếu nhóm có bật Era)', 'Era (if the group uses Eras)'], ['Không chia Era', 'No Era'],
  ['Lưu thay đổi', 'Save changes'], ['Chọn nhóm nội dung.', 'Choose a content group.'],
  ['? Lịch sử Snapshot sẽ được giữ lại.', '? Snapshot history will be kept.'],
  ['Quản lý nhóm YouTube', 'Manage YouTube groups'], ['Tạo nhóm lớn tùy ý. Mỗi nhóm có thể chứa video trực tiếp hoặc bật phân nhóm theo Era.', 'Create any big group. Each group can hold videos directly or be split by Era.'],
  ['Tên nhóm mới, ví dụ: Fancam, Performance…', 'New group name, e.g. Fancam, Performance…'],
  ['Chia video trong nhóm theo Era', 'Split videos in this group by Era'], ['Có phân nhóm Era', 'Uses Eras'], ['Video trực tiếp', 'Direct videos'],
  ['Tạo nhóm', 'Create group'], ['Xóa nhóm', 'Delete group'], ['Lưu nhóm', 'Save group'], ['Chưa có nhóm nào.', 'No groups yet.'],
  ['? Các video sẽ được chuyển về nhóm Fancam/Video quảng cáo cũ nếu có.', '? Videos will be moved back to the old Fancam/Promo group if present.'],
  ['Quản lý Era', 'Manage Eras'], ['Tên Era mới:', 'New Era name:'], ['Tên Era mới', 'New Era name'], ['Tạo Era', 'Create Era'], ['Đổi tên', 'Rename'], ['Chưa có Era.', 'No Eras yet.'],
  ['YouTube · Nội dung', 'YouTube · Content'], ['nội dung đang theo dõi ·', 'items being tracked ·'],
  ['Muốn tạo nhóm mới hoặc chỉnh Era? Dùng mục “Quản lý nhóm / Era” bên trái.', 'Want a new group or to edit Eras? Use “Manage groups / Eras” on the left.'],
  ['＋ Thêm link mới', '＋ Add new links'],
  ['Dán một hoặc nhiều link, mỗi dòng một link. Hệ thống vẫn dùng add-item hiện tại để lấy metadata và số liệu', 'Paste one or more links, one per line. The system still uses the existing add-item function to fetch metadata and numbers'],
  ['sau đó gắn video vào nhóm đã chọn.', 'then attaches the video to the chosen group.'],
  ['Era (tùy chọn)', 'Era (optional)'], ['＋ Tạo Era mới…', '＋ Create new Era…'], ['Thêm và bắt đầu theo dõi', 'Add and start tracking'],
  ['Danh sách nội dung', 'Content list'], ['Hãy tạo nhóm YouTube trước.', 'Please create a YouTube group first.'],
  ['Nhập tên Era mới.', 'Enter a new Era name.'], ['Era không hợp lệ.', 'Invalid Era.'],
  ['Đang xử lý từng link…', 'Processing each link…'], ['(sẽ được bổ sung khi đồng bộ)', '(will be filled in on sync)'], ['Tải lại danh sách', 'Reload list'],
  ['Snapshot thủ công · Công cụ nâng cao', 'Manual snapshots · Advanced tool'],
  ['Không cần nhập Snapshot mỗi ngày. Dữ liệu được lấy tự động qua daily-sync. Chỉ dùng trang này để sửa hoặc bổ sung dữ liệu khi API gặp sự cố.', 'No need to enter snapshots daily; data is fetched automatically by daily-sync. Use this page only to fix or add data when the API has problems.'],
  ['Giá trị bộ đếm', 'Counter value'], ['Giá trị', 'Value'], ['Lý do / ghi chú', 'Reason / note'], ['Lưu Snapshot', 'Save snapshot'],
  ['Nạp để sửa', 'Load to edit'], ['Chưa có Snapshot.', 'No snapshots yet.'], ['Nguồn', 'Source'], ['Ngày', 'Date'],
  ['Ghi đè hoặc tạo Snapshot cho ngày đã chọn?', 'Overwrite or create a snapshot for the selected date?'],
  ['Đã lưu Snapshot thủ công.', 'Manual snapshot saved.'],
  ['Xuất toàn bộ lịch sử', 'Export full history'], ['Các cột: platform, external_id, title, snapshot_date, metric_value, source, status.', 'Columns: platform, external_id, title, snapshot_date, metric_value, source, status.'],
  ['⬇ Xuất CSV', '⬇ Export CSV'], ['Nhập dữ liệu lịch sử', 'Import history data'],
  ['Chỉ nhập dữ liệu có nguồn đáng tin cậy. Mục phải được thêm trước.', 'Only import data from reliable sources. The item must be added first.'],
  ['Nhập CSV', 'Import CSV'], ['Chọn file CSV.', 'Choose a CSV file.'], ['Thiếu cột bắt buộc.', 'Missing required columns.'],
  ['Đã nhập', 'Imported'], ['Bỏ qua dòng:', 'Skipped rows:'], ['dòng.', 'rows.'],
  ['Tất cả (toàn cục)', 'All (global)'], ['Tên cột mốc, ví dụ: 1 triệu', 'Milestone name, e.g. 1 million'], ['Ngưỡng', 'Threshold'],
  ['Thêm cột mốc', 'Add milestone'], ['Toàn cục', 'Global'], ['Chưa đạt', 'Not reached'], ['Cột mốc', 'Milestones'], ['Xóa cột mốc này?', 'Delete this milestone?'],
  ['Cài đặt website', 'Website settings'], ['Tên website', 'Website name'], ['Mô tả ngắn', 'Short description'], ['Lưu cài đặt', 'Save settings'], ['Đã lưu.', 'Saved.'],
  ['Tên', 'Name'], ['lượt phát', 'plays'], ['lượt xem', 'views'], ['Chưa có', 'None yet'], ['Nhóm nội dung', 'Content groups'], ['Nhóm', 'Group'],
  ['Xóa', 'Delete']
].sort((a, b) => b[0].length - a[0].length);

export function trVi2En(s) {
  if (!s || typeof s !== 'string') return s;
  let o = s;
  for (const [v, e] of PAIRS) if (o.includes(v)) o = o.split(v).join(e);
  return o;
}
const VI = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđĐ]/i;
const ATTRS = ['placeholder', 'title', 'aria-label'];

export function translateTree(root) {
  if (!location.hash.startsWith('#/admin')) return; // chỉ dịch trang admin
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = []; for (let n = w.nextNode(); n; n = w.nextNode()) nodes.push(n);
  for (const n of nodes) {
    const p = n.parentElement; if (!p || /^(SCRIPT|STYLE|TEXTAREA)$/.test(p.tagName) || !VI.test(n.nodeValue)) continue;
    const v = trVi2En(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v;
  }
  root.querySelectorAll('[placeholder],[title],[aria-label]').forEach(el => ATTRS.forEach(a => {
    const x = el.getAttribute(a); if (x && VI.test(x)) { const v = trVi2En(x); if (v !== x) el.setAttribute(a, v); }
  }));
}

let obs = null;
export function setAdminTranslate(on, root) {
  obs?.disconnect(); obs = null;
  if (!on || !root) return;
  let busy = false;
  const run = () => { if (busy) return; busy = true; obs.disconnect(); try { translateTree(root); } finally { obs.observe(root, cfg); busy = false; } };
  const cfg = { childList: true, subtree: true, characterData: true };
  obs = new MutationObserver(run);
  translateTree(root); obs.observe(root, cfg);
}
