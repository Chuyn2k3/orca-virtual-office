# Văn phòng ảo cho Orca

Panel ở thanh bên phải của Orca, hiện các bot như đang làm chung một văn phòng. Mỗi nhóm chat là một phòng, mỗi bot một bàn, một biệt danh và một bộ đồ riêng. Có nhiều dự án thì chọn phòng ở hàng tên trên cùng.

| Bot | Biệt danh | Vẽ theo |
|---|---|---|
| Manager | Vạn Lĩnh Đạo Sỹ | Lý Huỳnh: nón nỉ, kính tròn đen, đồ Tàu |
| BA | Tăng Thế Chí | Truyện chưa thấy tả. Vẽ ông chủ Chợ Lớn râu dài, giống con trai là Tăng Phật Long |
| Designer | Dương Thiên Cửu | Truyện chưa thấy tả, vẽ tự do |
| Ideas | Bất Đảo Ông | Năm Cóc: sống trong thân búp bê, thích bắt cóc |
| DevLead | Ngọc Thể Lỗ Ban Tử | Đại Trường: đồ kaki cũ, mặt nạ giấy |
| Developer | Lục Vương Tư Rồng | Trần Hải Long: đàn ông khoảng 50, có con chuột bạch đi cùng |
| Docs | Viễn Từ Đại Sư | Bảy Săm: lão tăng cao to vạm vỡ, râu dài |
| QA | Kim Thủ Thần Y | Lục Tỷ: khăn rằn, áo bà ba đen, dùng kim |

Biệt danh lấy từ truyện của Lâm Gia Thái Bảo, chỉ để hiển thị. Khi nhắn tin vẫn gọi bot bằng tên thật. Panel hẹp thì biệt danh nằm trong danh sách bên dưới, panel rộng thì hiện cả ở bàn.

| Nhìn thấy | Nghĩa là |
|---|---|
| Gõ phím rồi đập Enter (mũ bật lên, phím văng, lá bùa vọt ra), bàn có đèn rọi, bảng tên sáng màu có ba chấm nhấp nháy, các bàn rảnh mờ đi | Đang làm |
| Đèn và bảng tên màu cam, giọt mồ hôi, gõ chậm hẳn | Đang làm hơn 30 phút, nên mở chat xem lại |
| Bàn không sáng | Rảnh |
| Ngủ gật, Zzz | Rảnh hơn 45 phút |
| Nhảy lên, sao bắn ra | Vừa xong một lượt |
| Dấu ! hồng | Chờ bạn duyệt ở mục Needs you |
| Dấu ! đỏ | Lượt gần nhất bị lỗi |
| Bot cầm cuộn thánh chỉ đi sang bàn khác | Vừa giao việc cho bot đó |
| Hạc giấy bay sang bàn khác | Vừa hỏi, trả lời hoặc nhắn cho bot đó |
| Vành sáng quanh cái đỉnh đồng, kèm số như 2/7 | Số việc đã xong trên tổng số việc |
| Màn hình lớn trên tường | Mỗi thẻ một việc, mỗi cột một trạng thái |
| Âm binh bay cạnh đỉnh | Mỗi con là một worker đang chạy (tối đa bốn) |

Các dấu hiệu trên đều theo dữ liệu thật của Orca. Bot rảnh thỉnh thoảng cựa quậy, con rùa và câu nói khi bấm vào bot thì chỉ để vui. Khi máy bật chế độ giảm chuyển động thì mọi thứ đứng yên.

Dưới căn phòng là danh sách bot, bảng việc, worker và các tin trao đổi. Bấm vào bot hoặc tin nhắn để đọc nội dung.

## Chỉ xem

Plugin chỉ chạy năm lệnh xem của Orca, liệt kê trong `src/cli.ts`: danh sách bot, danh sách chat, danh sách việc, tin nhắn giữa các bot (cả nội dung), worker đang chạy. Không gửi tin, không giao việc, không sửa file, không dùng mạng. Chỉ đọc khi panel đang mở. Bot đang bận được đọc khoảng 4 giây một lần, bot rảnh đọc thưa hơn.

Orca vẫn xếp plugin vào loại **trusted worker** vì nó phải chạy lệnh `orca`. Loại này có quyền ngang tài khoản của bạn trên máy, nên chỉ cài bản bạn tin.

## Cài

Repo này riêng tư, nên máy phải đăng nhập GitHub trước, chỉ một lần:

```powershell
gh auth login
gh auth setup-git
```

Cài thẳng từ GitHub, không cần tải repo về:

```powershell
orca plugin install Chuyn2k3/orca-virtual-office
```

Lần đầu, lệnh dừng lại với `approval_required`, liệt kê quyền plugin cần và in sẵn một lệnh có `--approve`. Xem rồi chạy lệnh đó. Orca báo plugin đang tắt thì chạy `orca plugin system on`.

Mở panel, cập nhật, tắt, gỡ:

```powershell
orca plugin open chuyn2k3.virtual-office --panel office
orca plugin update chuyn2k3.virtual-office
orca plugin disable chuyn2k3.virtual-office
orca plugin uninstall chuyn2k3.virtual-office
```

Tắt hoặc gỡ không ảnh hưởng tới bot, prompt hay dự án. Muốn cài cả công ty 8 bot trên máy mới thì xem `INSTALL.md` trong repo `Chuyn2k3/ai-company`.

Cài từ folder để sửa code: `orca plugin install <folder>`. Bản này có tên `local.virtual-office`, Orca coi là plugin khác với bản cài từ GitHub, nên chỉ cài một trong hai.

## Sửa

- `src/cli.ts`: các lệnh xem được phép
- `src/office.ts`: đổi dữ liệu của Orca thành phòng, người, tin nhắn
- `panel/names.js`: biệt danh và câu nói vui
- `panel/scene.js`: hình vẽ, chỗ ngồi, màu áo của từng vai
- `panel/office.js`: cập nhật màn hình, bot đi lại

Chạy `orca plugin test .` sau khi sửa.
