import { normalizeText } from '../lib/format.js';

// Dữ liệu chuẩn hóa hành chính Việt Nam (63 Tỉnh/Thành phố, Quận/Huyện, Phường/Xã)
export const VN_LOCATIONS = [
  {
    name: 'Thành phố Hà Nội',
    aliases: ['ha noi', 'tp ha noi', 'hanoi'],
    districts: [
      { name: 'Quận Ba Đình', wards: ['Phường Phúc Xá', 'Phường Trúc Bạch', 'Phường Vĩnh Phúc', 'Phường Cống Vị', 'Phường Liễu Giai', 'Phường Nguyễn Trung Trực', 'Phường Quán Thánh', 'Phường Ngọc Hà', 'Phường Điện Biên', 'Phường Đội Cấn', 'Phường Ngọc Khánh', 'Phường Kim Mã', 'Phường Giảng Võ', 'Phường Thành Công'] },
      { name: 'Quận Hoàn Kiếm', wards: ['Phường Phúc Tân', 'Phường Đồng Xuân', 'Phường Hàng Mã', 'Phường Hàng Buồm', 'Phường Hàng Đào', 'Phường Hàng Bồ', 'Phường Cửa Đông', 'Phường Lý Thái Tổ', 'Phường Hàng Bạc', 'Phường Hàng Gai', 'Phường Chương Dương', 'Phường Hàng Trống', 'Phường Cửa Nam', 'Phường Hàng Bông', 'Phường Tràng Tiền', 'Phường Trần Hưng Đạo', 'Phường Phan Chu Trinh', 'Phường Hàng Bài'] },
      { name: 'Quận Cầu Giấy', wards: ['Phường Nghĩa Đô', 'Phường Nghĩa Tân', 'Phường Mai Dịch', 'Phường Dịch Vọng', 'Phường Dịch Vọng Hậu', 'Phường Quan Hoa', 'Phường Yên Hòa', 'Phường Trung Hòa'] },
      { name: 'Quận Đống Đa', wards: ['Phường Cát Linh', 'Phường Văn Miếu', 'Phường Quốc Tử Giám', 'Phường Láng Thượng', 'Phường Ô Chợ Dừa', 'Phường Văn Chương', 'Phường Hàng Bột', 'Phường Láng Hạ', 'Phường Khâm Thiên', 'Phường Thổ Quan', 'Phường Nam Đồng', 'Phường Trung Phụng', 'Phường Quang Trung', 'Phường Trung Liệt', 'Phường Phương Liên', 'Phường Thịnh Quang', 'Phường Trung Tự', 'Phường Kim Liên', 'Phường Phương Mai', 'Phường Ngã Tư Sở', 'Phường Khương Thượng'] },
      { name: 'Quận Hai Bà Trưng', wards: ['Phường Nguyễn Du', 'Phường Bạch Đằng', 'Phường Phạm Đình Hổ', 'Phường Lê Đại Hành', 'Phường Đồng Nhân', 'Phường Phố Huế', 'Phường Đống Mác', 'Phường Thanh Lương', 'Phường Thanh Nhàn', 'Phường Cầu Dền', 'Phường Bách Khoa', 'Phường Đồng Tâm', 'Phường Vĩnh Tuy', 'Phường Bạch Mai', 'Phường Quỳnh Mai', 'Phường Quỳnh Lôi', 'Phường Minh Khai', 'Phường Trương Định'] },
      { name: 'Quận Thanh Xuân', wards: ['Phường Nhân Chính', 'Phường Thượng Đình', 'Phường Khương Trung', 'Phường Khương Mai', 'Phường Thanh Xuân Trung', 'Phường Phương Liệt', 'Phường Hạ Đình', 'Phường Khương Đình', 'Phường Thanh Xuân Bắc', 'Phường Thanh Xuân Nam', 'Phường Kim Giang'] },
      { name: 'Quận Hoàng Mai', wards: ['Phường Thanh Trì', 'Phường Vĩnh Hưng', 'Phường Định Công', 'Phường Mai Động', 'Phường Tương Mai', 'Phường Đại Kim', 'Phường Tân Mai', 'Phường Hoàng Văn Thụ', 'Phường Giáp Bát', 'Phường Lĩnh Nam', 'Phường Thịnh Liệt', 'Phường Trần Phú', 'Phường Hoàng Liệt', 'Phường Yên Sở'] },
      { name: 'Quận Long Biên', wards: ['Phường Thượng Thanh', 'Phường Ngọc Thụy', 'Phường Giang Biên', 'Phường Đức Giang', 'Phường Việt Hưng', 'Phường Gia Thụy', 'Phường Ngọc Lâm', 'Phường Phúc Lợi', 'Phường Bồ Đề', 'Phường Sài Đồng', 'Phường Long Biên', 'Phường Thạch Bàn', 'Phường Phúc Đồng', 'Phường Cự Khối'] },
      { name: 'Quận Nam Từ Liêm', wards: ['Phường Cầu Diễn', 'Phường Xuân Phương', 'Phường Phương Canh', 'Phường Mỹ Đình 1', 'Phường Mỹ Đình 2', 'Phường Tây Mỗ', 'Phường Mễ Trì', 'Phường Phú Đô', 'Phường Đại Mỗ', 'Phường Trung Văn'] },
      { name: 'Quận Bắc Từ Liêm', wards: ['Phường Thượng Cát', 'Phường Liên Mạc', 'Phường Đông Ngạc', 'Phường Đức Thắng', 'Phường Thụy Phương', 'Phường Tây Tựu', 'Phường Xuân Đỉnh', 'Phường Xuân Tảo', 'Phường Minh Khai', 'Phường Cổ Nhuế 1', 'Phường Cổ Nhuế 2', 'Phường Phú Diễn', 'Phường Phúc Diễn'] },
      { name: 'Quận Tây Hồ', wards: ['Phường Phú Thượng', 'Phường Nhật Tân', 'Phường Tứ Liên', 'Phường Quảng An', 'Phường Xuân La', 'Phường Yên Phụ', 'Phường Bưởi', 'Phường Thụy Khuê'] },
      { name: 'Quận Hà Đông', wards: ['Phường Nguyễn Trãi', 'Phường Mộ Lao', 'Phường Văn Quán', 'Phường Vạn Phúc', 'Phường Yết Kiêu', 'Phường Quang Trung', 'Phường La Khê', 'Phường Phú La', 'Phường Phúc La', 'Phường Hà Cầu', 'Phường Yên Nghĩa', 'Phường Kiến Hưng', 'Phường Phú Lãm', 'Phường Phú Lương', 'Phường Dương Nội', 'Phường Đồng Mai', 'Phường Biên Giang'] },
      { name: 'Huyện Đông Anh', wards: ['Thị trấn Đông Anh', 'Xã Cổ Loa', 'Xã Hải Bối', 'Xã Kim Chung', 'Xã Vĩnh Ngọc', 'Xã Uy Nỗ'] },
      { name: 'Huyện Gia Lâm', wards: ['Thị trấn Trâu Quỳ', 'Thị trấn Yên Viên', 'Xã Đa Tốn', 'Xã Kiêu Kỵ', 'Xã Dương Xá', 'Xã Ninh Hiệp'] },
      { name: 'Huyện Thanh Trì', wards: ['Thị trấn Văn Điển', 'Xã Tân Triều', 'Xã Tứ Hiệp', 'Xã Ngũ Hiệp', 'Xã Thanh Liệt'] },
      { name: 'Huyện Hoài Đức', wards: ['Thị trấn Trạm Trôi', 'Xã An Khánh', 'Xã An Thượng', 'Xã Vân Canh', 'Xã Kim Chung'] },
      { name: 'Huyện Sóc Sơn', wards: ['Thị trấn Sóc Sơn', 'Xã Phú Minh', 'Xã Mai Đình', 'Xã Phù Lỗ'] },
      { name: 'Thị xã Sơn Tây', wards: ['Phường Lê Lợi', 'Phường Quang Trung', 'Phường Phú Thịnh', 'Phường Ngô Quyền'] },
    ],
  },
  {
    name: 'Thành phố Hồ Chí Minh',
    aliases: ['tp ho chi minh', 'tp. ho chi minh', 'ho chi minh', 'hcm', 'tphcm', 'sai gon'],
    districts: [
      { name: 'Quận 1', wards: ['Phường Tân Định', 'Phường Đa Kao', 'Phường Bến Nghé', 'Phường Bến Thành', 'Phường Nguyễn Thái Bình', 'Phường Phạm Ngũ Lão', 'Phường Cầu Ông Lãnh', 'Phường Cô Giang', 'Phường Nguyễn Cư Trinh', 'Phường Cầu Kho'] },
      { name: 'Quận 3', wards: ['Phường 1', 'Phường 2', 'Phường 3', 'Phường 4', 'Phường 5', 'Phường Võ Thị Sáu', 'Phường 9', 'Phường 10', 'Phường 11', 'Phường 12', 'Phường 13', 'Phường 14'] },
      { name: 'Quận 4', wards: ['Phường 1', 'Phường 2', 'Phường 3', 'Phường 4', 'Phường 6', 'Phường 8', 'Phường 9', 'Phường 10', 'Phường 13', 'Phường 14', 'Phường 15', 'Phường 16', 'Phường 18'] },
      { name: 'Quận 5', wards: ['Phường 1', 'Phường 2', 'Phường 3', 'Phường 4', 'Phường 5', 'Phường 6', 'Phường 7', 'Phường 8', 'Phường 9', 'Phường 10', 'Phường 11', 'Phường 12', 'Phường 13', 'Phường 14'] },
      { name: 'Quận 6', wards: ['Phường 1', 'Phường 2', 'Phường 3', 'Phường 4', 'Phường 5', 'Phường 6', 'Phường 7', 'Phường 8', 'Phường 9', 'Phường 10', 'Phường 11', 'Phường 12', 'Phường 13', 'Phường 14'] },
      { name: 'Quận 7', wards: ['Phường Tân Thuận Đông', 'Phường Tân Thuận Tây', 'Phường Tân Kiểng', 'Phường Tân Hưng', 'Phường Bình Thuận', 'Phường Tân Quy', 'Phường Phú Thuận', 'Phường Tân Phú', 'Phường Tân Phong', 'Phường Phú Mỹ'] },
      { name: 'Quận 8', wards: ['Phường 1', 'Phường 2', 'Phường 3', 'Phường 4', 'Phường 5', 'Phường 6', 'Phường 7', 'Phường 8', 'Phường 9', 'Phường 10', 'Phường 11', 'Phường 12', 'Phường 13', 'Phường 14', 'Phường 15', 'Phường 16'] },
      { name: 'Quận 10', wards: ['Phường 1', 'Phường 2', 'Phường 4', 'Phường 5', 'Phường 6', 'Phường 7', 'Phường 8', 'Phường 9', 'Phường 10', 'Phường 11', 'Phường 12', 'Phường 13', 'Phường 14', 'Phường 15'] },
      { name: 'Quận 11', wards: ['Phường 1', 'Phường 2', 'Phường 3', 'Phường 4', 'Phường 5', 'Phường 6', 'Phường 7', 'Phường 8', 'Phường 9', 'Phường 10', 'Phường 11', 'Phường 12', 'Phường 13', 'Phường 14', 'Phường 15', 'Phường 16'] },
      { name: 'Quận 12', wards: ['Phường Thạnh Xuân', 'Phường Thạnh Lộc', 'Phường Hiệp Thành', 'Phường Thới An', 'Phường Tân Chánh Hiệp', 'Phường An Phú Đông', 'Phường Tân Thới Hiệp', 'Phường Trung Mỹ Tây', 'Phường Tân Hưng Thuận', 'Phường Đông Hưng Thuận', 'Phường Tân Thới Nhất'] },
      { name: 'Quận Bình Thạnh', wards: ['Phường 1', 'Phường 2', 'Phường 3', 'Phường 5', 'Phường 6', 'Phường 7', 'Phường 11', 'Phường 12', 'Phường 13', 'Phường 14', 'Phường 15', 'Phường 17', 'Phường 19', 'Phường 21', 'Phường 22', 'Phường 24', 'Phường 25', 'Phường 26', 'Phường 27', 'Phường 28'] },
      { name: 'Quận Gò Vấp', wards: ['Phường 1', 'Phường 3', 'Phường 4', 'Phường 5', 'Phường 6', 'Phường 7', 'Phường 8', 'Phường 9', 'Phường 10', 'Phường 11', 'Phường 12', 'Phường 13', 'Phường 14', 'Phường 15', 'Phường 16', 'Phường 17'] },
      { name: 'Quận Phú Nhuận', wards: ['Phường 1', 'Phường 2', 'Phường 3', 'Phường 4', 'Phường 5', 'Phường 7', 'Phường 8', 'Phường 9', 'Phường 10', 'Phường 11', 'Phường 13', 'Phường 15', 'Phường 17'] },
      { name: 'Quận Tân Bình', wards: ['Phường 1', 'Phường 2', 'Phường 3', 'Phường 4', 'Phường 5', 'Phường 6', 'Phường 7', 'Phường 8', 'Phường 9', 'Phường 10', 'Phường 11', 'Phường 12', 'Phường 13', 'Phường 14', 'Phường 15'] },
      { name: 'Quận Tân Phú', wards: ['Phường Tân Sơn Nhì', 'Phường Tây Thạnh', 'Phường Sơn Kỳ', 'Phường Tân Quý', 'Phường Tân Thành', 'Phường Phú Thọ Hòa', 'Phường Phú Thạnh', 'Phường Phú Trung', 'Phường Hòa Thạnh', 'Phường Hiệp Tân', 'Phường Tân Thới Hòa'] },
      { name: 'Quận Bình Tân', wards: ['Phường Bình Hưng Hòa', 'Phường Bình Hưng Hòa A', 'Phường Bình Hưng Hòa B', 'Phường Bình Trị Đông', 'Phường Bình Trị Đông A', 'Phường Bình Trị Đông B', 'Phường Tân Tạo', 'Phường Tân Tạo A', 'Phường An Lạc', 'Phường An Lạc A'] },
      { name: 'Thành phố Thủ Đức', wards: ['Phường Thảo Điền', 'Phường An Phú', 'Phường An Khánh', 'Phường Thủ Thiêm', 'Phường Bình Thọ', 'Phường Linh Chiểu', 'Phường Linh Đông', 'Phường Linh Trung', 'Phường Hiệp Bình Chánh', 'Phường Hiệp Bình Phước', 'Phường Phước Long A', 'Phường Phước Long B', 'Phường Tăng Nhơn Phú A', 'Phường Tăng Nhơn Phú B', 'Phường Long Thạnh Mỹ'] },
      { name: 'Huyện Bình Chánh', wards: ['Thị trấn Tân Túc', 'Xã Bình Hưng', 'Xã Vĩnh Lộc A', 'Xã Vĩnh Lộc B', 'Xã Phong Phú', 'Xã Tân Kiên'] },
      { name: 'Huyện Hóc Môn', wards: ['Thị trấn Hóc Môn', 'Xã Bà Điểm', 'Xã Xuân Thới Thượng', 'Xã Tân Xuân', 'Xã Trung Chánh'] },
      { name: 'Huyện Nhà Bè', wards: ['Thị trấn Nhà Bè', 'Xã Phước Kiển', 'Xã Phước Lộc', 'Xã Nhơn Đức', 'Xã Phú Xuân'] },
      { name: 'Huyện Củ Chi', wards: ['Thị trấn Củ Chi', 'Xã Tân Thông Hội', 'Xã Tân Phú Trung', 'Xã Trung An'] },
    ],
  },
  {
    name: 'Thành phố Đà Nẵng',
    aliases: ['da nang', 'tp da nang'],
    districts: [
      { name: 'Quận Hải Châu', wards: ['Phường Thanh Bình', 'Phường Thuận Phước', 'Phường Thạch Thang', 'Phường Hải Châu I', 'Phường Hải Châu II', 'Phường Phước Ninh', 'Phường Hòa Thuận Tây', 'Phường Hòa Thuận Đông', 'Phường Nam Dương', 'Phường Bình Hiên', 'Phường Bình Thuận', 'Phường Hòa Cường Bắc', 'Phường Hòa Cường Nam'] },
      { name: 'Quận Thanh Khê', wards: ['Phường Tam Thuận', 'Phường Thanh Khê Tây', 'Phường Thanh Khê Đông', 'Phường Xuân Hà', 'Phường Tân Chính', 'Phường Chính Gián', 'Phường Vĩnh Trung', 'Phường Thạc Gián', 'Phường An Khê', 'Phường Hòa Khê'] },
      { name: 'Quận Sơn Trà', wards: ['Phường Thọ Quang', 'Phường Nại Hiên Đông', 'Phường Mân Thái', 'Phường An Hải Bắc', 'Phường Phước Mỹ', 'Phường An Hải Tây', 'Phường An Hải Đông'] },
      { name: 'Quận Ngũ Hành Sơn', wards: ['Phường Mỹ An', 'Phường Khuê Mỹ', 'Phường Hòa Quý', 'Phường Hòa Hải'] },
      { name: 'Quận Liên Chiểu', wards: ['Phường Hòa Hiệp Bắc', 'Phường Hòa Hiệp Nam', 'Phường Hòa Khánh Bắc', 'Phường Hòa Khánh Nam', 'Phường Hòa Minh'] },
      { name: 'Quận Cẩm Lệ', wards: ['Phường Khuê Trung', 'Phường Hòa Phát', 'Phường Hòa An', 'Phường Hòa Thọ Tây', 'Phường Hòa Thọ Đông', 'Phường Hòa Xuân'] },
      { name: 'Huyện Hòa Vang', wards: ['Xã Hòa Bắc', 'Xã Hòa Liên', 'Xã Hòa Ninh', 'Xã Hòa Sơn', 'Xã Hòa Nhơn', 'Xã Hòa Phong', 'Xã Hòa Châu', 'Xã Hòa Tiến'] },
    ],
  },
  {
    name: 'Thành phố Hải Phòng',
    aliases: ['hai phong', 'tp hai phong'],
    districts: [
      { name: 'Quận Hồng Bàng', wards: ['Phường Quán Toan', 'Phường Hùng Vương', 'Phường Sở Dầu', 'Phường Thượng Lý', 'Phường Hạ Lý', 'Phường Minh Khai', 'Phường Trại Chuối', 'Phường Hoàng Văn Thụ', 'Phường Phan Bội Châu'] },
      { name: 'Quận Ngô Quyền', wards: ['Phường Máy Chai', 'Phường Máy Tơ', 'Phường Vạn Mỹ', 'Phường Cầu Tre', 'Phường Lạc Viên', 'Phường Gia Viên', 'Phường Đông Khê', 'Phường Cầu Đất', 'Phường Lê Lợi', 'Phường Đằng Giang', 'Phường Lạch Tray', 'Phường Đổng Quốc Bình'] },
      { name: 'Quận Lê Chân', wards: ['Phường Cát Dài', 'Phường An Biên', 'Phường Lam Sơn', 'Phường An Dương', 'Phường Trần Nguyên Hãn', 'Phường Hồ Nam', 'Phường Trại Cau', 'Phường Dư Hàng', 'Phường Hàng Kênh', 'Phường Kênh Dương', 'Phường Vĩnh Niệm'] },
      { name: 'Quận Hải An', wards: ['Phường Đông Hải 1', 'Phường Đông Hải 2', 'Phường Đằng Lâm', 'Phường Thành Tô', 'Phường Đằng Hải', 'Phường Nam Hải', 'Phường Cát Bi', 'Phường Tràng Cát'] },
      { name: 'Quận Kiến An', wards: ['Phường Quán Trữ', 'Phường Lãm Hà', 'Phường Đồng Hòa', 'Phường Bắc Sơn', 'Phường Nam Sơn', 'Phường Ngọc Sơn', 'Phường Trần Thành Ngọ', 'Phường Văn Đẩu'] },
      { name: 'Quận Dương Kinh', wards: ['Phường Đa Phúc', 'Phường Hưng Đạo', 'Phường Anh Dũng', 'Phường Hải Thành', 'Phường Hòa Nghĩa', 'Phường Tân Thành'] },
      { name: 'Quận Đồ Sơn', wards: ['Phường Ngọc Xuyên', 'Phường Hải Sơn', 'Phường Vạn Hương', 'Phường Minh Đức', 'Phường Bàng La', 'Phường Hợp Đức'] },
      { name: 'Huyện Thủy Nguyên', wards: ['Thị trấn Núi Đèo', 'Thị trấn Minh Đức', 'Xã Thủy Đường', 'Xã Tân Dương', 'Xã Dương Quan'] },
      { name: 'Huyện An Dương', wards: ['Thị trấn An Dương', 'Xã An Đồng', 'Xã Đồng Thái', 'Xã Nam Sơn'] },
    ],
  },
  {
    name: 'Thành phố Cần Thơ',
    aliases: ['can tho', 'tp can tho'],
    districts: [
      { name: 'Quận Ninh Kiều', wards: ['Phường Cái Khế', 'Phường An Hòa', 'Phường Thới Bình', 'Phường An Nghiệp', 'Phường An Cư', 'Phường Tân An', 'Phường An Phú', 'Phường Xuân Khánh', 'Phường Hưng Lợi', 'Phường An Khánh', 'Phường An Bình'] },
      { name: 'Quận Bình Thủy', wards: ['Phường Bình Thủy', 'Phường Trà An', 'Phường Trà Nóc', 'Phường Thới An Đông', 'Phường An Thới', 'Phường Bùi Hữu Nghĩa', 'Phường Long Hòa', 'Phường Long Tuyền'] },
      { name: 'Quận Cái Răng', wards: ['Phường Lê Bình', 'Phường Hưng Phú', 'Phường Hưng Thạnh', 'Phường Ba Láng', 'Phường Thường Thạnh', 'Phường Phú Thứ', 'Phường Tân Phú'] },
      { name: 'Quận Ô Môn', wards: ['Phường Châu Văn Liêm', 'Phường Thới Hòa', 'Phường Thới Long', 'Phường Long Hưng', 'Phường Thới An', 'Phường Phước Thới', 'Phường Trường Lạc'] },
      { name: 'Quận Thốt Nốt', wards: ['Phường Thốt Nốt', 'Phường Thới Thuận', 'Phường Thuận An', 'Phường Tân Lộc', 'Phường Trung Nhứt', 'Phường Thạnh Hòa'] },
    ],
  },
  {
    name: 'Tỉnh Bình Dương',
    aliases: ['binh duong'],
    districts: [
      { name: 'Thành phố Thủ Dầu Một', wards: ['Phường Hiệp Thành', 'Phường Phú Lợi', 'Phường Phú Cường', 'Phường Phú Hòa', 'Phường Phú Thọ', 'Phường Chánh Nghĩa', 'Phường Định Hòa', 'Phường Hòa Phú', 'Phường Phú Mỹ', 'Phường Phú Tân'] },
      { name: 'Thành phố Dĩ An', wards: ['Phường Dĩ An', 'Phường Tân Bình', 'Phường Tân Đông Hiệp', 'Phường Bình An', 'Phường Bình Thắng', 'Phường Đông Hòa', 'Phường An Bình'] },
      { name: 'Thành phố Thuận An', wards: ['Phường An Thạnh', 'Phường Lái Thiêu', 'Phường Bình Chuẩn', 'Phường Thuận Giao', 'Phường An Phú', 'Phường Hưng Định', 'Phường Bình Hòa', 'Phường Vĩnh Phú'] },
      { name: 'Thành phố Tân Uyên', wards: ['Phường Uyên Hưng', 'Phường Tân Phước Khánh', 'Phường Thái Hòa', 'Phường Khánh Bình', 'Phường Tân Hiệp'] },
      { name: 'Thành phố Bến Cát', wards: ['Phường Mỹ Phước', 'Phường Chánh Phú Hòa', 'Phường Hòa Lợi', 'Phường Tân Định', 'Phường Thới Hòa'] },
    ],
  },
  {
    name: 'Tỉnh Đồng Nai',
    aliases: ['dong nai'],
    districts: [
      { name: 'Thành phố Biên Hòa', wards: ['Phường Trảng Dài', 'Phường Tân Phong', 'Phường Tân Biên', 'Phường Hố Nai', 'Phường Tân Hòa', 'Phường Tân Hiệp', 'Phường Bửu Long', 'Phường Quang Vinh', 'Phường Trung Dũng', 'Phường Thống Nhất', 'Phường Quyết Thắng', 'Phường Tam Hiệp', 'Phường Long Bình', 'Phường An Bình', 'Phường Long Bình Tân', 'Phường Phước Tân', 'Phường Tam Phước'] },
      { name: 'Thành phố Long Khánh', wards: ['Phường Xuân Trung', 'Phường Xuân Thanh', 'Phường Xuân Bình', 'Phường Xuân An', 'Phường Xuân Hòa', 'Phường Phú Bình'] },
      { name: 'Huyện Long Thành', wards: ['Thị trấn Long Thành', 'Xã An Phước', 'Xã Long Đức', 'Xã Lộc An', 'Xã Tam An'] },
      { name: 'Huyện Nhơn Trạch', wards: ['Thị trấn Hiệp Phước', 'Xã Phước Thiền', 'Xã Long Tân', 'Xã Đại Phước'] },
      { name: 'Huyện Trảng Bom', wards: ['Thị trấn Trảng Bom', 'Xã Hố Nai 3', 'Xã Bắc Sơn', 'Xã Bình Minh', 'Xã Quảng Tiến'] },
    ],
  },
  {
    name: 'Tỉnh Khánh Hòa',
    aliases: ['khanh hoa', 'nha trang'],
    districts: [
      { name: 'Thành phố Nha Trang', wards: ['Phường Vĩnh Hòa', 'Phường Vĩnh Hải', 'Phường Vĩnh Phước', 'Phường Vĩnh Thọ', 'Phường Xương Huân', 'Phường Vạn Thắng', 'Phường Phương Sài', 'Phường Ngọc Hiệp', 'Phường Phước Hòa', 'Phường Tân Lập', 'Phường Phước Tiến', 'Phường Lộc Thọ', 'Phường Phước Hải', 'Phường Vĩnh Nguyên', 'Phường Vĩnh Trường'] },
      { name: 'Thành phố Cam Ranh', wards: ['Phường Cam Nghĩa', 'Phường Cam Phúc Bắc', 'Phường Cam Phúc Nam', 'Phường Cam Lộc', 'Phường Cam Phú', 'Phường Ba Ngòi', 'Phường Cam Thuận', 'Phường Cam Lợi', 'Phường Cam Linh'] },
      { name: 'Thị xã Ninh Hòa', wards: ['Phường Ninh Hiệp', 'Phường Ninh Giang', 'Phường Ninh Đa', 'Phường Ninh Hải'] },
    ],
  },
  {
    name: 'Tỉnh Thừa Thiên Huế',
    aliases: ['thua thien hue', 'hue'],
    districts: [
      { name: 'Thành phố Huế', wards: ['Phường Đông Ba', 'Phường Gia Hội', 'Phường Thuận Hòa', 'Phường Thuận Lộc', 'Phường Tây Lộc', 'Phường Phú Hậu', 'Phường Kim Long', 'Phường Vỹ Dạ', 'Phường Phường Đúc', 'Phường Vĩnh Ninh', 'Phường Phú Hội', 'Phường Phú Nhuận', 'Phường Xuân Phú', 'Phường Trường An', 'Phường Phước Vĩnh', 'Phường An Cựu', 'Phường An Đông'] },
      { name: 'Thị xã Hương Thủy', wards: ['Phường Phú Bài', 'Phường Thủy Lương', 'Phường Thủy Châu', 'Phường Thủy Phương'] },
      { name: 'Thị xã Hương Trà', wards: ['Phường Tứ Hạ', 'Phường Hương Văn', 'Phường Hương Xuân'] },
    ],
  },
  {
    name: 'Tỉnh Bắc Ninh',
    aliases: ['bac ninh'],
    districts: [
      { name: 'Thành phố Bắc Ninh', wards: ['Phường Vũ Ninh', 'Phường Đáp Cầu', 'Phường Thị Cầu', 'Phường Kinh Bắc', 'Phường Vệ An', 'Phường Tiền An', 'Phường Đại Phúc', 'Phường Ninh Xá', 'Phường Suối Hoa', 'Phường Võ Cường', 'Phường Hòa Long', 'Phường Vạn An'] },
      { name: 'Thành phố Từ Sơn', wards: ['Phường Đông Ngàn', 'Phường Tân Hồng', 'Phường Đình Bảng', 'Phường Trang Hạ', 'Phường Đồng Nguyên', 'Phường Châu Khê'] },
      { name: 'Huyện Yên Phong', wards: ['Thị trấn Chờ', 'Xã Yên Trung', 'Xã Long Châu', 'Xã Đông Phong'] },
      { name: 'Thị xã Quế Võ', wards: ['Phường Phố Mới', 'Phường Phương Liễu', 'Phường Nhân Hòa', 'Phường Đại Xuân'] },
    ],
  },
  {
    name: 'Tỉnh Quảng Ninh',
    aliases: ['quang ninh', 'ha long'],
    districts: [
      { name: 'Thành phố Hạ Long', wards: ['Phường Bãi Cháy', 'Phường Hòn Gai', 'Phường Bạch Đằng', 'Phường Hồng Hải', 'Phường Hồng Gai', 'Phường Cao Thắng', 'Phường Cao Xanh', 'Phường Giếng Đáy', 'Phường Hùng Thắng', 'Phường Tuần Châu', 'Phường Hà Tu', 'Phường Hà Phong'] },
      { name: 'Thành phố Cẩm Phả', wards: ['Phường Cẩm Trung', 'Phường Cẩm Thành', 'Phường Cẩm Bình', 'Phường Cẩm Đông', 'Phường Cẩm Thủy', 'Phường Cửa Ông'] },
      { name: 'Thành phố Uông Bí', wards: ['Phường Quang Trung', 'Phường Thanh Sơn', 'Phường Yên Thanh', 'Phường Trưng Vương', 'Phường Phương Đông'] },
      { name: 'Thành phố Móng Cái', wards: ['Phường Ka Long', 'Phường Trần Phú', 'Phường Hòa Lạc', 'Phường Ninh Dương', 'Phường Trà Cổ'] },
    ],
  },
  {
    name: 'Tỉnh Bà Rịa - Vũng Tàu',
    aliases: ['ba ria vung tau', 'vung tau', 'ba ria'],
    districts: [
      { name: 'Thành phố Vũng Tàu', wards: ['Phường 1', 'Phường 2', 'Phường 3', 'Phường 4', 'Phường 5', 'Phường 7', 'Phường 8', 'Phường 9', 'Phường 10', 'Phường 11', 'Phường 12', 'Phường Thắng Nhất', 'Phường Thắng Nhì', 'Phường Thắng Tam', 'Phường Nguyễn An Ninh', 'Phường Rạch Dừa'] },
      { name: 'Thành phố Bà Rịa', wards: ['Phường Phước Hưng', 'Phường Phước Trung', 'Phường Phước Hiệp', 'Phường Phước Nguyên', 'Phường Long Hương', 'Phường Long Toàn'] },
      { name: 'Thị xã Phú Mỹ', wards: ['Phường Phú Mỹ', 'Phường Mỹ Xuân', 'Phường Tân Phước', 'Phường Phước Hòa'] },
    ],
  },
  {
    name: 'Tỉnh Lâm Đồng',
    aliases: ['lam dong', 'da lat'],
    districts: [
      { name: 'Thành phố Đà Lạt', wards: ['Phường 1', 'Phường 2', 'Phường 3', 'Phường 4', 'Phường 5', 'Phường 6', 'Phường 7', 'Phường 8', 'Phường 9', 'Phường 10', 'Phường 11', 'Phường 12'] },
      { name: 'Thành phố Bảo Lộc', wards: ['Phường 1', 'Phường 2', 'Phường B\'Lao', 'Phường Lộc Phát', 'Phường Lộc Tiến', 'Phường Lộc Sơn'] },
      { name: 'Huyện Đức Trọng', wards: ['Thị trấn Liên Nghĩa', 'Xã Hiệp Thạnh', 'Xã Liên Hiệp', 'Xã Phú Hội'] },
    ],
  },
  {
    name: 'Tỉnh Nghệ An',
    aliases: ['nghe an', 'vinh'],
    districts: [
      { name: 'Thành phố Vinh', wards: ['Phường Đông Vĩnh', 'Phường Hà Huy Tập', 'Phường Lê Lợi', 'Phường Quán Bàu', 'Phường Hưng Bình', 'Phường Hưng Phúc', 'Phường Hưng Dũng', 'Phường Cửa Nam', 'Phường Quang Trung', 'Phường Đội Cung', 'Phường Lê Mao', 'Phường Trường Thi', 'Phường Bến Thủy', 'Phường Hồng Sơn', 'Phường Trung Đô', 'Phường Vinh Tân'] },
      { name: 'Thị xã Cửa Lò', wards: ['Phường Nghi Thủy', 'Phường Nghi Tân', 'Phường Thu Thủy', 'Phường Nghi Hương', 'Phường Nghi Thu'] },
      { name: 'Thị xã Hoàng Mai', wards: ['Phường Quỳnh Thiện', 'Phường Quỳnh Dị', 'Phường Mai Hùng'] },
    ],
  },
  {
    name: 'Tỉnh Thanh Hóa',
    aliases: ['thanh hoa'],
    districts: [
      { name: 'Thành phố Thanh Hóa', wards: ['Phường Hàm Rồng', 'Phường Đông Thọ', 'Phường Nam Ngạn', 'Phường Trường Thi', 'Phường Điện Biên', 'Phường Phú Sơn', 'Phường Lam Sơn', 'Phường Ba Đình', 'Phường Ngọc Trạo', 'Phường Đông Vệ', 'Phường Đông Sơn', 'Phường Tân Sơn', 'Phường Đông Hương', 'Phường Đông Hải'] },
      { name: 'Thành phố Sầm Sơn', wards: ['Phường Bắc Sơn', 'Phường Trung Sơn', 'Phường Trường Sơn', 'Phường Quảng Tiến', 'Phường Quảng Cư'] },
      { name: 'Thị xã Bỉm Sơn', wards: ['Phường Bắc Sơn', 'Phường Ba Đình', 'Phường Lam Sơn', 'Phường Ngọc Trạo'] },
    ],
  },
  { name: 'Tỉnh An Giang', districts: [{ name: 'Thành phố Long Xuyên', wards: ['Phường Mỹ Bình', 'Phường Mỹ Long', 'Phường Đông Xuyên', 'Phường Mỹ Xuyên', 'Phường Bình Khánh'] }, { name: 'Thành phố Châu Đốc', wards: ['Phường Châu Phú A', 'Phường Châu Phú B', 'Phường Núi Sam'] }] },
  { name: 'Tỉnh Bắc Giang', districts: [{ name: 'Thành phố Bắc Giang', wards: ['Phường Hoàng Văn Thụ', 'Phường Ngô Quyền', 'Phường Lê Lợi', 'Phường Trần Phú', 'Phường Xương Giang'] }, { name: 'Thị xã Việt Yên', wards: ['Phường Bích Động', 'Phường Nếnh', 'Phường Quang Châu'] }] },
  { name: 'Tỉnh Bắc Kạn', districts: [{ name: 'Thành phố Bắc Kạn', wards: ['Phường Nguyễn Thị Minh Khai', 'Phường Sông Cầu', 'Phường Đức Xuân', 'Phường Phùng Chí Kiên'] }] },
  { name: 'Tỉnh Bạc Liêu', districts: [{ name: 'Thành phố Bạc Liêu', wards: ['Phường 1', 'Phường 2', 'Phường 3', 'Phường 5', 'Phường 7', 'Phường 8'] }] },
  { name: 'Tỉnh Bến Tre', districts: [{ name: 'Thành phố Bến Tre', wards: ['Phường 4', 'Phường 5', 'Phường 6', 'Phường 7', 'Phường 8', 'Phường Phú Khương', 'Phường Phú Tân'] }] },
  { name: 'Tỉnh Bình Định', districts: [{ name: 'Thành phố Quy Nhơn', wards: ['Phường Lê Lợi', 'Phường Trần Phú', 'Phường Lý Thường Kiệt', 'Phường Nguyễn Văn Cừ', 'Phường Ghềnh Ráng', 'Phường Ngô Mây'] }] },
  { name: 'Tỉnh Bình Phước', districts: [{ name: 'Thành phố Đồng Xoài', wards: ['Phường Tân Phú', 'Phường Tân Đồng', 'Phường Tân Bình', 'Phường Tân Xuân', 'Phường Tân Thiện'] }] },
  { name: 'Tỉnh Bình Thuận', districts: [{ name: 'Thành phố Phan Thiết', wards: ['Phường Phú Thủy', 'Phường Phú Trinh', 'Phường Bình Hưng', 'Phường Đức Nghĩa', 'Phường Mũi Né', 'Phường Hàm Tiến'] }] },
  { name: 'Tỉnh Cà Mau', districts: [{ name: 'Thành phố Cà Mau', wards: ['Phường 1', 'Phường 2', 'Phường 4', 'Phường 5', 'Phường 6', 'Phường 7', 'Phường 8', 'Phường 9'] }] },
  { name: 'Tỉnh Cao Bằng', districts: [{ name: 'Thành phố Cao Bằng', wards: ['Phường Hợp Giang', 'Phường Sông Bằng', 'Phường Sông Hiến', 'Phường Tân Giang'] }] },
  { name: 'Tỉnh Đắk Lắk', districts: [{ name: 'Thành phố Buôn Ma Thuột', wards: ['Phường Tân Lập', 'Phường Tân Hòa', 'Phường Tân An', 'Phường Thống Nhất', 'Phường Thành Nhất', 'Phường Thắng Lợi', 'Phường Tân Lợi', 'Phường Ea Tam'] }] },
  { name: 'Tỉnh Đắk Nông', districts: [{ name: 'Thành phố Gia Nghĩa', wards: ['Phường Nghĩa Đức', 'Phường Nghĩa Thành', 'Phường Nghĩa Phú', 'Phường Nghĩa Tân', 'Phường Nghĩa Trung'] }] },
  { name: 'Tỉnh Điện Biên', districts: [{ name: 'Thành phố Điện Biên Phủ', wards: ['Phường Mường Thanh', 'Phường Him Lam', 'Phường Tân Thanh', 'Phường Noong Bua'] }] },
  { name: 'Tỉnh Đồng Tháp', districts: [{ name: 'Thành phố Cao Lãnh', wards: ['Phường 1', 'Phường 2', 'Phường 3', 'Phường 4', 'Phường Mỹ Phú'] }, { name: 'Thành phố Sa Đéc', wards: ['Phường 1', 'Phường 2', 'Phường 3', 'Phường An Hòa'] }] },
  { name: 'Tỉnh Gia Lai', districts: [{ name: 'Thành phố Pleiku', wards: ['Phường Tây Sơn', 'Phường Hoa Lư', 'Phường Diên Hồng', 'Phường Hội Thương', 'Phường Phù Đổng'] }] },
  { name: 'Tỉnh Hà Giang', districts: [{ name: 'Thành phố Hà Giang', wards: ['Phường Trần Phú', 'Phường Minh Khai', 'Phường Nguyễn Trãi', 'Phường Ngọc Hà'] }] },
  { name: 'Tỉnh Hà Nam', districts: [{ name: 'Thành phố Phủ Lý', wards: ['Phường Quang Trung', 'Phường Lương Khánh Thiện', 'Phường Minh Khai', 'Phường Hai Bà Trưng', 'Phường Châu Sơn'] }] },
  { name: 'Tỉnh Hà Tĩnh', districts: [{ name: 'Thành phố Hà Tĩnh', wards: ['Phường Trần Phú', 'Phường Nam Hà', 'Phường Bắc Hà', 'Phường Nguyễn Du', 'Phường Tân Giang'] }] },
  { name: 'Tỉnh Hải Dương', districts: [{ name: 'Thành phố Hải Dương', wards: ['Phường Quang Trung', 'Phường Trần Hưng Đạo', 'Phường Nguyễn Trãi', 'Phường Lê Thanh Nghị', 'Phường Tân Bình', 'Phường Thanh Bình'] }, { name: 'Thành phố Chí Linh', wards: ['Phường Sao Đỏ', 'Phường Cộng Hòa', 'Phường Phả Lại'] }] },
  { name: 'Tỉnh Hậu Giang', districts: [{ name: 'Thành phố Vị Thanh', wards: ['Phường 1', 'Phường 3', 'Phường 4', 'Phường 5', 'Phường 7'] }] },
  { name: 'Tỉnh Hòa Bình', districts: [{ name: 'Thành phố Hòa Bình', wards: ['Phường Phương Lâm', 'Phường Đồng Tiến', 'Phường Tân Thịnh', 'Phường Hữu Nghị'] }] },
  { name: 'Tỉnh Hưng Yên', districts: [{ name: 'Thành phố Hưng Yên', wards: ['Phường Hiến Nam', 'Phường Quang Trung', 'Phường Lê Lợi', 'Phường Minh Khai'] }, { name: 'Huyện Văn Giang', wards: ['Thị trấn Văn Giang', 'Xã Xuân Quan', 'Xã Phụng Công', 'Xã Nghĩa Trụ'] }] },
  { name: 'Tỉnh Kiên Giang', districts: [{ name: 'Thành phố Rạch Giá', wards: ['Phường Vĩnh Thanh Vân', 'Phường Vĩnh Thanh', 'Phường Vĩnh Lạc', 'Phường An Hòa', 'Phường Rạch Sỏi'] }, { name: 'Thành phố Phú Quốc', wards: ['Phường Dương Đông', 'Phường An Thới', 'Xã Cửa Dương'] }] },
  { name: 'Tỉnh Kon Tum', districts: [{ name: 'Thành phố Kon Tum', wards: ['Phường Quang Trung', 'Phường Quyết Thắng', 'Phường Thắng Lợi', 'Phường Duy Tân'] }] },
  { name: 'Tỉnh Lai Châu', districts: [{ name: 'Thành phố Lai Châu', wards: ['Phường Quyết Thắng', 'Phường Tân Phong', 'Phường Quyết Tiến', 'Phường Đoàn Kết'] }] },
  { name: 'Tỉnh Lạng Sơn', districts: [{ name: 'Thành phố Lạng Sơn', wards: ['Phường Hoàng Văn Thụ', 'Phường Tam Thanh', 'Phường Vĩnh Trại', 'Phường Đông Kinh', 'Phường Chi Lăng'] }] },
  { name: 'Tỉnh Lào Cai', districts: [{ name: 'Thành phố Lào Cai', wards: ['Phường Cốc Lếu', 'Phường Kim Tân', 'Phường Bắc Cường', 'Phường Nam Cường', 'Phường Pom Hán'] }, { name: 'Thị xã Sa Pa', wards: ['Phường Sa Pa', 'Phường Cầu Mây', 'Phường Hàm Rồng'] }] },
  { name: 'Tỉnh Long An', districts: [{ name: 'Thành phố Tân An', wards: ['Phường 1', 'Phường 2', 'Phường 3', 'Phường 4', 'Phường 5', 'Phường 6'] }, { name: 'Huyện Bến Lức', wards: ['Thị trấn Bến Lức', 'Xã Thanh Phú', 'Xã Mỹ Yên'] }, { name: 'Huyện Đức Hòa', wards: ['Thị trấn Hậu Nghĩa', 'Thị trấn Đức Hòa', 'Xã Đức Hòa Hạ'] }] },
  { name: 'Tỉnh Nam Định', districts: [{ name: 'Thành phố Nam Định', wards: ['Phường Hạ Long', 'Phường Trần Tế Xương', 'Phường Vị Hoàng', 'Phường Vị Xuyên', 'Phường Quang Trung', 'Phường Cửa Bắc', 'Phường Lộc Vượng'] }] },
  { name: 'Tỉnh Ninh Bình', districts: [{ name: 'Thành phố Ninh Bình', wards: ['Phường Đông Thành', 'Phường Tân Thành', 'Phường Thanh Bình', 'Phường Vân Giang', 'Phường Bích Đào', 'Phường Phúc Thành'] }] },
  { name: 'Tỉnh Ninh Thuận', districts: [{ name: 'Thành phố Phan Rang - Tháp Chàm', wards: ['Phường Đô Vinh', 'Phường Phước Mỹ', 'Phường Bảo An', 'Phường Phủ Hà', 'Phường Thanh Sơn', 'Phường Mỹ Bình'] }] },
  { name: 'Tỉnh Phú Thọ', districts: [{ name: 'Thành phố Việt Trì', wards: ['Phường Gia Cẩm', 'Phường Tiên Cát', 'Phường Nông Trang', 'Phường Tân Dân', 'Phường Thanh Miếu', 'Phường Dữu Lâu'] }] },
  { name: 'Tỉnh Phú Yên', districts: [{ name: 'Thành phố Tuy Hòa', wards: ['Phường 1', 'Phường 2', 'Phường 4', 'Phường 5', 'Phường 7', 'Phường 9', 'Phường Phú Lâm'] }] },
  { name: 'Tỉnh Quảng Bình', districts: [{ name: 'Thành phố Đồng Hới', wards: ['Phường Hải Thành', 'Phường Đồng Phú', 'Phường Bắc Lý', 'Phường Nam Lý', 'Phường Đức Ninh Đông'] }] },
  { name: 'Tỉnh Quảng Nam', districts: [{ name: 'Thành phố Tam Kỳ', wards: ['Phường Tân Thạnh', 'Phường Phước Hòa', 'Phường An Mỹ', 'Phường Hòa Hương'] }, { name: 'Thành phố Hội An', wards: ['Phường Minh An', 'Phường Cẩm Phô', 'Phường Sơn Phong', 'Phường Cẩm Châu', 'Phường Cẩm An'] }] },
  { name: 'Tỉnh Quảng Ngãi', districts: [{ name: 'Thành phố Quảng Ngãi', wards: ['Phường Lê Hồng Phong', 'Phường Trần Phú', 'Phường Quảng Phú', 'Phường Nghĩa Chánh', 'Phường Chánh Lộ'] }] },
  { name: 'Tỉnh Quảng Trị', districts: [{ name: 'Thành phố Đông Hà', wards: ['Phường 1', 'Phường 2', 'Phường 3', 'Phường 4', 'Phường 5', 'Phường Đông Giang'] }] },
  { name: 'Tỉnh Sóc Trăng', districts: [{ name: 'Thành phố Sóc Trăng', wards: ['Phường 1', 'Phường 2', 'Phường 3', 'Phường 4', 'Phường 6', 'Phường 7'] }] },
  { name: 'Tỉnh Sơn La', districts: [{ name: 'Thành phố Sơn La', wards: ['Phường Chiềng Lề', 'Phường Tô Hiệu', 'Phường Quyết Thắng', 'Phường Quyết Tâm'] }] },
  { name: 'Tỉnh Tây Ninh', districts: [{ name: 'Thành phố Tây Ninh', wards: ['Phường 1', 'Phường 2', 'Phường 3', 'Phường 4', 'Phường Hiệp Ninh', 'Phường Ninh Sơn'] }] },
  { name: 'Tỉnh Thái Bình', districts: [{ name: 'Thành phố Thái Bình', wards: ['Phường Lê Hồng Phong', 'Phường Bồ Xuyên', 'Phường Đề Thám', 'Phường Kỳ Bá', 'Phường Quang Trung', 'Phường Trần Lãm'] }] },
  { name: 'Tỉnh Thái Nguyên', districts: [{ name: 'Thành phố Thái Nguyên', wards: ['Phường Hoàng Văn Thụ', 'Phường Trưng Vương', 'Phường Quang Trung', 'Phường Phan Đình Phùng', 'Phường Túc Duyên', 'Phường Tân Thịnh', 'Phường Đồng Quang'] }] },
  { name: 'Tỉnh Tiền Giang', districts: [{ name: 'Thành phố Mỹ Tho', wards: ['Phường 1', 'Phường 4', 'Phường 5', 'Phường 6', 'Phường 8', 'Phường 10', 'Phường Tân Long'] }] },
  { name: 'Tỉnh Trà Vinh', districts: [{ name: 'Thành phố Trà Vinh', wards: ['Phường 1', 'Phường 2', 'Phường 3', 'Phường 4', 'Phường 5', 'Phường 6', 'Phường 7'] }] },
  { name: 'Tỉnh Tuyên Quang', districts: [{ name: 'Thành phố Tuyên Quang', wards: ['Phường Phan Thiết', 'Phường Minh Xuân', 'Phường Tân Quang', 'Phường Hưng Thành'] }] },
  { name: 'Tỉnh Vĩnh Long', districts: [{ name: 'Thành phố Vĩnh Long', wards: ['Phường 1', 'Phường 2', 'Phường 3', 'Phường 4', 'Phường 5', 'Phường 8', 'Phường 9'] }] },
  { name: 'Tỉnh Vĩnh Phúc', districts: [{ name: 'Thành phố Vĩnh Yên', wards: ['Phường Liên Bảo', 'Phường Đống Đa', 'Phường Ngô Quyền', 'Phường Tích Sơn', 'Phường Khai Quang'] }, { name: 'Thành phố Phúc Yên', wards: ['Phường Trưng Trắc', 'Phường Trưng Nhị', 'Phường Hùng Vương', 'Phường Phúc Thắng'] }] },
  { name: 'Tỉnh Yên Bái', districts: [{ name: 'Thành phố Yên Bái', wards: ['Phường Yên Thịnh', 'Phường Yên Ninh', 'Phường Minh Tân', 'Phường Nguyễn Thái Học', 'Phường Đồng Tâm'] }] },
];

export const VN_PROVINCES = VN_LOCATIONS.map((p) => p.name);

export function findProvince(input) {
  const q = normalizeText(input);
  if (!q) return null;
  return (
    VN_LOCATIONS.find((p) => normalizeText(p.name) === q) ||
    VN_LOCATIONS.find((p) => (p.aliases || []).some((a) => normalizeText(a) === q)) ||
    VN_LOCATIONS.find((p) => normalizeText(p.name).includes(q) || q.includes(normalizeText(p.name).replace(/^(tinh|thanh pho)\s+/, ''))) ||
    null
  );
}

export function getDistricts(provinceInput) {
  const province = findProvince(provinceInput);
  return province ? province.districts.map((d) => d.name) : [];
}

export function getWards(provinceInput, districtInput) {
  const province = findProvince(provinceInput);
  if (!province) return [];
  const q = normalizeText(districtInput);
  if (!q) return [];
  const district =
    province.districts.find((d) => normalizeText(d.name) === q) ||
    province.districts.find((d) => normalizeText(d.name).includes(q));
  return district ? district.wards : [];
}

export function formatFullAddress(addr) {
  if (!addr) return '';
  return [addr.addressLine, addr.ward, addr.district, addr.province]
    .map((part) => (part || '').trim())
    .filter(Boolean)
    .join(', ');
}
