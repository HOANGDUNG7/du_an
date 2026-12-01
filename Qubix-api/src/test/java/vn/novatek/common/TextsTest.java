package vn.novatek.common;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class TextsTest {

    @Test
    void normalizeBoDauVaChuHoa() {
        assertThat(Texts.normalize("Bàn phím cơ ĐẸP")).isEqualTo("ban phim co dep");
        assertThat(Texts.normalize(null)).isEmpty();
    }

    @Test
    void slugifyTaoSlugAnToan() {
        assertThat(Texts.slugify("Bàn phím & chuột!")).isEqualTo("ban-phim-chuot");
        assertThat(Texts.slugify("???")).isEqualTo("item");
    }

    @Test
    void likeContainsThoatKyTuDacBiet() {
        assertThat(Texts.likeContains("50%_off")).isEqualTo("%50\\%\\_off%");
        assertThat(Texts.likeContains(null)).isEqualTo("%%");
    }
}
