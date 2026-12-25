import React from "react";
import { Box, Text, SimpleGrid } from "@chakra-ui/react";
import BookCardRec from "../Cards/BookCardRec";
const RecommendList = ({ details, similar = [] }) => {
  const author = details?.volumeInfo?.authors?.[0];
  const validSimilar = Array.isArray(similar) ? similar.slice(0, 4) : [];

  if (validSimilar.length === 0) {
    return null;
  }

  return (
    <>
      <Box my="4%">
        <Text
          fontWeight={"bold"}
          fontSize={"2rem"}
          colorScheme={"purple"}
          mb={"1%"}
        >
          {author ? `Similar books from ${author}` : "Similar books"}
        </Text>
        <SimpleGrid columns={{ base: 4, lg: 4, md: 2, sm: 2 }} spacing={"10px"} minChildWidth="380px">
          {validSimilar.map((book) => (
            <BookCardRec key={book.id} book={book} />
          ))}
        </SimpleGrid>
      </Box>
    </>
  );
};

export default RecommendList;
